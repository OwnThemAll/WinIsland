import { env, pipeline, TextStreamer, InterruptableStoppingCriteria, StoppingCriteriaList } from "@huggingface/transformers";

type ChatRole = "system" | "user" | "assistant";
type WorkerChatMessage = { role: ChatRole; content: string };
type QwenWorkerRequest =
  | { type: "load"; id: number }
  | { type: "generate"; id: number; messages: WorkerChatMessage[] }
  | { type: "interrupt"; targetId: number };

type QwenWorkerEnvironment = {
  wasmPaths?: string | { wasm?: string; mjs?: string };
  numThreads?: number;
  proxy?: boolean;
};

let generatorPromise: Promise<any> | null = null;
let activeGeneration: { requestId: number; stoppingCriteria: InstanceType<typeof InterruptableStoppingCriteria>; interrupted: boolean } | null = null;

const send = (message: Record<string, unknown>) => {
  self.postMessage(message);
};

const messageFromError = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

// The bundled ONNX Runtime binary is the SIMD build. Test the feature in
// this actual Worker/WebView before downloading the model, so unsupported
// WebView2 runtimes produce an actionable message instead of a generic
// "no available backend found" error.
const WASM_SIMD_PROBE = Uint8Array.from([
  0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
  0x01, 0x05, 0x01, 0x60, 0x00, 0x01, 0x7b,
  0x03, 0x02, 0x01, 0x00,
  0x0a, 0x16, 0x01, 0x14, 0x00, 0xfd, 0x0c,
  ...Array(16).fill(0),
  0x0b
]);

function assertWasmSimdSupport() {
  if (typeof WebAssembly === "undefined" || !WebAssembly.validate(WASM_SIMD_PROBE)) {
    throw new Error(
      "Эта версия WebView2 не поддерживает WebAssembly SIMD, необходимый локальному ONNX Runtime. " +
      "Обнови Microsoft Edge WebView2 Runtime и перезапусти WinIsland."
    );
  }
}

function describeWorkerError(error: unknown) {
  const message = messageFromError(error);
  if (/Unexpected token ['"]?</i.test(message) && message.includes("<")) {
    return (
      "Сервер вернул HTML вместо JSON или JavaScript-файла модели Qwen/ONNX. " +
      "Проверь доступ к Hugging Face и его CDN из WebView2. Подробности: " +
      message.slice(0, 170)
    );
  }
  if (!/no available backend found|\[wasm\]/i.test(message)) return message;
  const simdSupported = typeof WebAssembly !== "undefined" && WebAssembly.validate(WASM_SIMD_PROBE);
  return message + " · WebView: WebAssembly " +
    (typeof WebAssembly === "undefined" ? "недоступен" : "доступен") +
    ", SIMD " + (simdSupported ? "поддерживается" : "не поддерживается") +
    ", потоков ONNX: 1";
}

async function checkRuntimeAsset(url: string, kind: "wasm" | "mjs") {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store" });
  } catch (error) {
    throw new Error(
      "Не удалось обратиться к локальному файлу ONNX Runtime: " + url +
      (error instanceof Error ? " · " + error.message : "")
    );
  }

  const contentType = response.headers.get("content-type") || "не указан";
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error(
      "Локальный файл ONNX Runtime недоступен: HTTP " +
      response.status + " · " + url + " · " + contentType
    );
  }

  const reader = response.body?.getReader();
  let firstBytes: Uint8Array;
  if (reader) {
    const header = new Uint8Array(512);
    let offset = 0;
    while (offset < header.length) {
      const chunk = await reader.read();
      if (chunk.done || !chunk.value?.length) break;
      const size = Math.min(chunk.value.length, header.length - offset);
      header.set(chunk.value.subarray(0, size), offset);
      offset += size;
    }
    firstBytes = header.subarray(0, offset);
    await reader.cancel().catch(() => {});
  } else {
    firstBytes = new Uint8Array(await response.arrayBuffer()).slice(0, 512);
  }

  if (kind === "wasm") {
    if (
      firstBytes.length < 4 ||
      firstBytes[0] !== 0x00 ||
      firstBytes[1] !== 0x61 ||
      firstBytes[2] !== 0x73 ||
      firstBytes[3] !== 0x6d
    ) {
      throw new Error(
        "Вместо WebAssembly загружен другой ответ: " + url + " · " + contentType
      );
    }
    return;
  }

  const preview = new TextDecoder().decode(firstBytes).replace(/^\uFEFF/, "").trimStart();
  if (contentType.toLowerCase().includes("text/html") || preview.startsWith("<")) {
    throw new Error(
      "Вместо ONNX Runtime JavaScript WebView вернул HTML: " + url + " · " + contentType
    );
  }
  if (!preview) throw new Error("Файл ONNX Runtime JavaScript пуст: " + url);

  // Fetching bytes alone does not prove WebView2 can parse this module as
  // JavaScript. Import it once before Transformers.js initializes ONNX so an
  // HTML fallback or module-loader failure gets a direct, actionable error.
  try {
    await import(/* @vite-ignore */ url);
  } catch (error) {
    throw new Error(
      "Не удалось импортировать локальный модуль ONNX Runtime: " + url +
      " · " + messageFromError(error)
    );
  }
}

async function checkRemoteModelConfig(modelId: string) {
  const configUrl = "https://huggingface.co/" + modelId + "/resolve/main/config.json";
  let response: Response;
  try {
    response = await fetch(configUrl, { cache: "no-store", redirect: "follow" });
  } catch (error) {
    throw new Error(
      "Не удалось проверить конфигурацию Qwen на Hugging Face. " +
      "Проверь доступ к huggingface.co и его CDN из WebView2." +
      (error instanceof Error ? " · " + error.message : "")
    );
  }

  const contentType = response.headers.get("content-type") || "не указан";
  const responseUrl = response.url || configUrl;
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error(
      "Hugging Face не отдал конфигурацию Qwen: HTTP " +
      response.status + " · " + responseUrl + " · " + contentType
    );
  }

  const reader = response.body?.getReader();
  let bytes: Uint8Array;
  if (reader) {
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (total <= 256 * 1024) {
        const chunk = await reader.read();
        if (chunk.done) break;
        if (!chunk.value?.length) continue;
        total += chunk.value.length;
        if (total > 256 * 1024) {
          throw new Error("Конфигурация модели Qwen неожиданно большая.");
        }
        chunks.push(chunk.value);
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
  } else {
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > 256 * 1024) {
      throw new Error("Конфигурация модели Qwen неожиданно большая.");
    }
    bytes = new Uint8Array(buffer);
  }

  const preview = new TextDecoder().decode(bytes).replace(/^\uFEFF/, "").trimStart();
  if (contentType.toLowerCase().includes("text/html") || preview.startsWith("<")) {
    throw new Error(
      "Hugging Face вернул HTML вместо config.json Qwen: " + responseUrl + " · " + contentType
    );
  }

  let config: unknown;
  try {
    config = JSON.parse(preview);
  } catch {
    throw new Error(
      "Конфигурация Qwen получена, но не является корректным JSON: " + responseUrl
    );
  }

  if (
    !config ||
    typeof config !== "object" ||
    (config as { model_type?: unknown }).model_type !== "qwen3" ||
    !Array.isArray((config as { architectures?: unknown }).architectures) ||
    !(config as { architectures: unknown[] }).architectures.includes("Qwen3ForCausalLM")
  ) {
    throw new Error(
      "Hugging Face вернул неожиданную архитектуру модели Qwen: " + responseUrl
    );
  }

  return responseUrl;
}

async function getGenerator(requestId: number) {
  if (!generatorPromise) {
    generatorPromise = (async () => {
      send({
        type: "progress",
        id: requestId,
        status: "runtime-check",
        progress: 0
      });
      assertWasmSimdSupport();
      const wasmRuntime = env.backends.onnx.wasm as unknown as QwenWorkerEnvironment;
      // The worker is served from the same Tauri origin as the app. Resolve
      // both runtime assets from the origin root, not relative to the worker
      // chunk under /assets/.
      const wasmDirectory = new URL("/onnx/", self.location.href);
      const wasmUrl = new URL("ort-wasm-simd-threaded.wasm", wasmDirectory).href;
      const mjsUrl = new URL("ort-wasm-simd-threaded.mjs", wasmDirectory).href;

      await Promise.all([
        checkRuntimeAsset(wasmUrl, "wasm"),
        checkRuntimeAsset(mjsUrl, "mjs")
      ]);

      wasmRuntime.wasmPaths = { wasm: wasmUrl, mjs: mjsUrl };
      // The dedicated worker itself keeps CPU inference off the React/UI thread.
      // Keep WASM single-threaded and disable ORT's nested proxy worker.
      wasmRuntime.numThreads = 1;
      wasmRuntime.proxy = false;

      // Transformers.js treats Web Workers as a separate environment from
      // Window-backed browsers. Its default allowLocalModels can therefore
      // probe /models/ first; Tauri's SPA fallback may answer that missing
      // path with index.html (HTML), which later fails as a model/config file.
      // WinIsland ships no local model directory, so load from the Hub and
      // keep the library's browser Cache API enabled for subsequent launches.
      env.allowLocalModels = false;
      env.allowRemoteModels = true;

      const modelId = "onnx-community/Qwen3-0.6B-Instruct-ONNX";
      await checkRemoteModelConfig(modelId);
      send({
        type: "progress",
        id: requestId,
        status: "model-config-ready",
        progress: 0
      });
      return await pipeline("text-generation", modelId, {
        device: "wasm",
        dtype: "q4",
        progress_callback: (info: { status: string; progress?: number; file?: string; name?: string }) => {
          send({
            type: "progress",
            id: requestId,
            status: info.status,
            file: info.file,
            progress: info.progress
          });
        }
      }) as any;
    })().catch(error => {
      generatorPromise = null;
      throw error;
    });
  }

  return generatorPromise;
}

function applyQwenChatTemplate() {
  const qwenChatTemplate = [
    "{%- for message in messages -%}",
    "{{- '<|im_start|>' + message['role'] + '\\n' + message['content'] + '<|im_end|>\\n' -}}",
    "{%- endfor -%}",
    "{%- if add_generation_prompt -%}",
    "{{- '<|im_start|>assistant\\n<think>\\n\\n</think>\\n\\n' -}}",
    "{%- endif -%}"
  ].join("");

  return qwenChatTemplate;
}

function extractAssistantText(generated: unknown) {
  if (typeof generated === "string") return generated;
  if (!Array.isArray(generated)) return "";

  for (let index = generated.length - 1; index >= 0; index -= 1) {
    const message = generated[index] as { role?: string; content?: unknown };
    if (message?.role !== "assistant") continue;
    if (typeof message.content === "string") return message.content;
    if (Array.isArray(message.content)) {
      return message.content.map((part: unknown) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          return String((part as { text: unknown }).text ?? "");
        }
        return "";
      }).join("");
    }
  }

  return "";
}

type SamplingOptions = {
  maxNewTokens: number;
  temperature: number;
  topP: number;
  topK: number;
  repetitionPenalty: number;
};

function normalizeForDuplicateCheck(value: string) {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function duplicateAnswerSimilarity(left: string, right: string) {
  const leftTokens = normalizeForDuplicateCheck(left).split(" ").filter(token => token.length > 2);
  const rightTokens = normalizeForDuplicateCheck(right).split(" ").filter(token => token.length > 2);
  if (leftTokens.length < 8 || rightTokens.length < 8) return 0;

  const leftSet = new Set(leftTokens);
  const rightSet = new Set(rightTokens);
  let intersection = 0;
  for (const token of leftSet) {
    if (rightSet.has(token)) intersection += 1;
  }
  const union = leftSet.size + rightSet.size - intersection;
  return union ? intersection / union : 0;
}

async function generateWithStreaming(
  generator: any,
  prompt: string,
  requestId: number,
  options: SamplingOptions
): Promise<{ generatedText: unknown; interrupted: boolean }> {
  const streamer = new TextStreamer(generator.tokenizer, {
    skip_prompt: true,
    skip_special_tokens: true,
    callback_function: (text: string) => {
      if (text) send({ type: "token", id: requestId, text });
    }
  });
  const stoppingCriteria = new InterruptableStoppingCriteria();
  const stoppingCriteriaList = new StoppingCriteriaList();
  stoppingCriteriaList.push(stoppingCriteria);
  const generationState = { requestId, stoppingCriteria, interrupted: false };
  activeGeneration = generationState;

  try {
    try {
      const result = await generator(prompt, {
        max_new_tokens: options.maxNewTokens,
        do_sample: true,
        temperature: options.temperature,
        top_p: options.topP,
        top_k: options.topK,
        repetition_penalty: options.repetitionPenalty,
        add_special_tokens: false,
        return_full_text: false,
        streamer,
        stopping_criteria: stoppingCriteriaList
      });
      return {
        generatedText: result?.[0]?.generated_text,
        interrupted: generationState.interrupted
      };
    } catch (error) {
      if (generationState.interrupted) {
        return { generatedText: "", interrupted: true };
      }
      throw error;
    }
  } finally {
    if (activeGeneration?.requestId === requestId) activeGeneration = null;
  }
}

async function handleRequest(request: Exclude<QwenWorkerRequest, { type: "interrupt" }>) {
  if (!request || typeof request.id !== "number") return;

  try {
    const generator = await getGenerator(request.id);

    if (request.type === "load") {
      send({ type: "ready", id: request.id });
      return;
    }

    // A Transformers.js pipeline instance is shared by this Worker. Starting
    // two generations at once can interleave tokenizer/streamer state and
    // overwrite the single active cancellation handle.
    if (activeGeneration) {
      throw new Error("Уже выполняется другой запрос Qwen. Дождись его завершения.");
    }

    const messages = Array.isArray(request.messages)
      ? request.messages
          .filter(message =>
            message &&
            (message.role === "system" || message.role === "user" || message.role === "assistant") &&
            typeof message.content === "string"
          )
          .slice(-8)
      : [];

    if (!messages.length) throw new Error("Не удалось подготовить сообщения для Qwen.");

    const prompt = generator.tokenizer.apply_chat_template(messages, {
      chat_template: applyQwenChatTemplate(),
      tokenize: false,
      add_generation_prompt: true
    }) as string;

    if (typeof prompt !== "string" || !prompt.includes("<|im_start|>assistant")) {
      throw new Error("Не удалось подготовить формат диалога Qwen.");
    }

    let generation = await generateWithStreaming(generator, prompt, request.id, {
      maxNewTokens: 192,
      temperature: 0.85,
      topP: 0.92,
      topK: 40,
      repetitionPenalty: 1.12
    });
    if (generation.interrupted) {
      send({ type: "cancelled", id: request.id });
      return;
    }

    let answer = extractAssistantText(generation.generatedText)
      .replace(/<think>[\s\S]*?(?:<\/think>|$)/g, "")
      .replace(/<\/?think>/g, "")
      .replace(/<\|im_end\|>/g, "")
      .trim();

    let previousAssistantIndex = -1;
    for (let index = messages.length - 2; index >= 0; index -= 1) {
      if (messages[index].role === "assistant") {
        previousAssistantIndex = index;
        break;
      }
    }
    const previousAssistant = previousAssistantIndex >= 0 ? messages[previousAssistantIndex].content : "";
    const previousUser = messages.slice(0, -1).reverse().find(message => message.role === "user")?.content || "";
    const currentUser = messages[messages.length - 1]?.role === "user" ? messages[messages.length - 1].content : "";
    const normalizedAnswer = normalizeForDuplicateCheck(answer);
    const normalizedPreviousAnswer = normalizeForDuplicateCheck(previousAssistant);
    const sameAnswer = normalizedAnswer === normalizedPreviousAnswer;
    const nearDuplicateAnswer = Boolean(
      normalizedAnswer.length >= 60 &&
      normalizedPreviousAnswer.length >= 60 &&
      duplicateAnswerSimilarity(answer, previousAssistant) >= 0.84
    );
    const isRepeatedAnswer = Boolean(
      normalizedAnswer &&
      previousAssistantIndex >= 0 &&
      (sameAnswer || nearDuplicateAnswer) &&
      normalizeForDuplicateCheck(currentUser) !== normalizeForDuplicateCheck(previousUser)
    );

    if (isRepeatedAnswer) {
      // The first streamed draft is discarded in the UI before the retry starts.
      send({ type: "reset", id: request.id });
      const retryMessages = messages
        .filter((_, index) => index !== previousAssistantIndex)
        .map(message => message.role === "system"
          ? {
              ...message,
              content: message.content + " Предыдущая попытка повторила прошлый ответ, хотя вопрос изменился. Ответь конкретно на последнюю реплику пользователя, не используй общий шаблон."
            }
          : message);
      const retryPrompt = generator.tokenizer.apply_chat_template(retryMessages, {
        chat_template: applyQwenChatTemplate(),
        tokenize: false,
        add_generation_prompt: true
      }) as string;

      generation = await generateWithStreaming(generator, retryPrompt, request.id, {
        maxNewTokens: 192,
        temperature: 0.95,
        topP: 0.95,
        topK: 50,
        repetitionPenalty: 1.15
      });
      if (generation.interrupted) {
        send({ type: "cancelled", id: request.id });
        return;
      }

      answer = extractAssistantText(generation.generatedText)
        .replace(/<think>[\s\S]*?(?:<\/think>|$)/g, "")
        .replace(/<\/?think>/g, "")
        .replace(/<\|im_end\|>/g, "")
        .trim();
    }

    send({ type: "complete", id: request.id, answer });
  } catch (error) {
    send({ type: "error", id: request.id, error: describeWorkerError(error) });
  }
}

self.addEventListener("message", event => {
  const request = (event as MessageEvent<QwenWorkerRequest>).data;
  if (!request || typeof request !== "object") return;

  if (request.type === "interrupt") {
    if (activeGeneration?.requestId === request.targetId) {
      activeGeneration.interrupted = true;
      activeGeneration.stoppingCriteria.interrupt();
    }
    return;
  }

  void handleRequest(request);
});

// Export types from TypeScript definitions
export * from "./generated/types";

// Export Zod schemas from api (with selective re-exports to avoid conflicts)
export {
  HealthCheckResponse,
  LegalAskBody,
  AskLegalResponse,
  LegalAskResponse,
  TranslateBody,
  TranslateResponse,
  TranslateTextBody,
  TranslateTextResponse,
  CreateCaseBody,
  UpdateCaseBody,
  SendOpenaiMessageBody,
  SendOpenaiVoiceMessageBody,
  CreateOpenaiConversationBody,
  GenerateOpenaiImageBody,
  GenerateOpenaiImageResponse,
} from "./generated/api";

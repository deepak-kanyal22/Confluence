export type AiProviderStatus = {
  id: string;
  label: string;
  model: string;
  configured: boolean;
};

export type AiStatus = {
  available: boolean;
  activeProvider: string | null;
  mode: string;
  providers: AiProviderStatus[];
};

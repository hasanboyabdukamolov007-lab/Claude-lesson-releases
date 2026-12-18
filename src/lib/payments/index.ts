import { stripeProvider } from "./stripe";
import { clickProvider, paymeProvider } from "./local";
import { devProvider } from "./dev";
import type { PaymentProvider } from "./types";

export const PROVIDERS: PaymentProvider[] = [paymeProvider, clickProvider, stripeProvider, devProvider];
export const enabledProviders = () => PROVIDERS.filter((p) => p.enabled());
export const provider = (id: string) => PROVIDERS.find((p) => p.id === id && p.enabled());
export type { PaymentProvider } from "./types";

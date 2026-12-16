/** A locally stored assistance-request preview; it is not sent to responders. */
export type DemoHelpCategory =
  | "Roadside assistance"
  | "Medical assistance"
  | "Police / personal safety"
  | "Fire / smoke"
  | "Other assistance";

export interface DemoHelpRequest {
  id: string;
  category: DemoHelpCategory;
  description: string;
  location: string;
  requestedAt: string;
}

import { api } from "@/services/api";

export type HelpAttachment = {
  id: string;
  filename: string;
  content_type: string;
  media_type: "image" | "video" | "unknown";
  size_bytes: number;
};

export type HelpAttachmentContent = HelpAttachment & {
  data_uri: string;
};

export function listHelpAttachments(requestId: number) {
  return api<HelpAttachment[]>(`/help/requests/${requestId}/attachments`);
}

export function getHelpAttachment(requestId: number, attachmentId: string) {
  return api<HelpAttachmentContent>(`/help/requests/${requestId}/attachments/${attachmentId}`);
}

export function removeHelpAttachment(requestId: number, attachmentId: string) {
  return api<{ deleted: boolean; attachment_id: string }>(
    `/help/requests/${requestId}/attachments/${attachmentId}/remove`,
    "POST",
    {},
  );
}

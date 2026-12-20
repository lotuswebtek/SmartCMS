export type TransactionalEmail = {
  to: string;
  subject: string;
  text: string;
};

export async function sendTransactionalEmail(
  message: TransactionalEmail,
): Promise<void> {
  console.info("[email] Transactional message", {
    to: message.to,
    subject: message.subject,
    text: message.text,
  });
}

/** Stagingen állíts külön jelszót (QA_LAB_PASSWORD env); lokális alapértelmezett csak laborra. */
export const QA_LAB_PASSWORD = process.env.QA_LAB_PASSWORD ?? 'TestPassword123!'

export const QA_LAB_EMAILS = {
  seller: 'qa-lab-seller@qa-live-bid.lab',
  buyerA: 'qa-lab-buyer-a@qa-live-bid.lab',
  buyerB: 'qa-lab-buyer-b@qa-live-bid.lab',
} as const
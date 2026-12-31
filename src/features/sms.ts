export type SmsSuggestion = {
  /** The message's id on this phone, used to remember it was handled. */
  id: string;
  amount: number;
  merchant: string;
  day: string;
};

/** Reading messages only exists in the installed Android app; elsewhere these do nothing. */
export async function turnOnSms(): Promise<void> {
  throw new Error('Reading bank messages needs the installed Android app.');
}

export async function scanSms(): Promise<SmsSuggestion[]> {
  return [];
}

export type Paise = number;
export type SplitMode = 'EQUAL' | 'ADVANCED';
export type ExpenseStatus = 'PAID' | 'UNPAID';
export type ExpenseFilter = 'ALL' | 'UNPAID' | 'PAID';

export interface Member {
  id: string;
  name: string;
  position: number;
}

export interface Share {
  memberId: string;
  amountPaise: Paise;
  paid: boolean;
  paidAt: string | null;
}

export interface Expense {
  id: string;
  title: string;
  amountPaise: Paise;
  payerId: string;
  splitMode: SplitMode;
  /** YYYY-MM-DD */
  date: string;
  notes: string;
  createdAt: string;
  shares: Share[];
}

export interface Group {
  id: string;
  name: string;
  createdAt: string;
  members: Member[];
  expenses: Expense[];
}

/** `fromMemberId` pays `toMemberId`. */
export interface Transfer {
  fromMemberId: string;
  toMemberId: string;
  amountPaise: Paise;
}

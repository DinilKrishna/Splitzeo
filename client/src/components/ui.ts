const btnBase =
  'inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-fg disabled:shadow-none disabled:hover:bg-disabled-bg disabled:hover:text-disabled-fg';
export const btnPrimary = `${btnBase} bg-cocoa text-white shadow-sm hover:bg-cocoa-hover active:bg-cocoa-active`;
export const btnSecondary = `${btnBase} bg-peach text-cocoa hover:bg-peach-hover active:bg-peach-hover`;
export const btnGhost = `${btnBase} bg-transparent text-cocoa hover:bg-tint active:bg-peach`;
export const btnDanger = `${btnBase} bg-danger-bg text-danger hover:bg-danger hover:text-white active:bg-danger-hover active:text-white`;
export const inputCls =
  'min-h-11 w-full rounded-xl bg-field px-3 text-base text-espresso ring-1 ring-inset ring-mocha placeholder:text-muted focus:ring-2 focus:ring-peach-hover read-only:text-muted';
export const errorText = 'text-sm font-medium text-danger';
export const badgeWarn =
  'inline-block rounded-full bg-warn-bg px-2.5 py-0.5 text-xs font-semibold text-cocoa';
export const badgeSuccess =
  'inline-block rounded-full bg-success-bg px-2.5 py-0.5 text-xs font-semibold text-success';
export const alertWarn = 'rounded-2xl bg-warn-bg p-3 text-sm font-medium text-cocoa';
export const alertDanger = 'rounded-2xl bg-danger-bg p-3 text-sm font-medium text-danger';
export const card = 'rounded-3xl bg-surface p-4 shadow-md';
export const iconLink =
  'flex min-h-11 min-w-11 items-center justify-center rounded-full text-xl text-cocoa hover:bg-tint';
export const btnSm = 'min-h-11 px-4 text-sm';
export const section = 'rounded-3xl bg-surface p-4 shadow-md sm:p-6';
export const addTile =
  'flex min-h-11 w-full items-center justify-center gap-1 rounded-2xl bg-tint px-4 text-sm font-semibold text-cocoa outline-2 -outline-offset-2 outline-dashed outline-mocha hover:bg-peach/60 disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-fg disabled:outline-transparent';

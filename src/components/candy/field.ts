// The prototype's .field styles, shared by every player form. Inputs stay
// light in dark mode, as the prototype's do, and use 17 px text so iOS
// doesn't zoom.

/** A label wrapping its input: `.field`. */
export const FIELD_LABEL = "mb-3 block text-candy-md font-bold";

export const FIELD_INPUT =
  "mt-1 block w-full rounded-candy-label border-3 border-card-edge bg-field px-3 pt-2 pb-1.5 text-candy-lg font-semibold text-field-ink [color-scheme:light] disabled:opacity-50 aria-invalid:border-err";

/** An inline error under a field. */
export const FIELD_ERROR = "mt-1 text-candy-md font-extrabold text-err";

/** `.check`: a checkbox row with its label. */
export const FIELD_CHECK = "flex min-h-11 items-center gap-2.5 font-bold";

export const FIELD_CHECKBOX = "size-5.5 flex-none accent-purple [color-scheme:light]";

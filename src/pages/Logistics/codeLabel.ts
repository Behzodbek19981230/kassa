/** "BBB502 Komplekt (12.00)": products with the same code differ only by this. Falls back to the bare code. */
export const codeLabel = (item: { code: string; code_label?: string | null }) => item.code_label || item.code;

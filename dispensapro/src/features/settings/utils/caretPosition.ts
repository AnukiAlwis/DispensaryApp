/**
 * Pixel position of a character in a textarea/input, relative to the element's top-left corner,
 * using a hidden mirror element with the same text styles. Used to open the suggestion list right
 * under the line being typed.
 */
const COPIED: Array<keyof CSSStyleDeclaration> = [
  "boxSizing", "width", "height", "overflowX", "overflowY",
  "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "fontStyle", "fontVariant", "fontWeight", "fontStretch", "fontSize", "lineHeight", "fontFamily",
  "textAlign", "textTransform", "textIndent", "letterSpacing", "wordSpacing", "tabSize",
];

export interface CaretPosition {
  top: number;
  left: number;
  height: number;
}

export function caretPosition(el: HTMLTextAreaElement | HTMLInputElement, index: number): CaretPosition {
  const style = window.getComputedStyle(el);
  const mirror = document.createElement("div");
  const isInput = el.nodeName === "INPUT";
  const ms = mirror.style as unknown as Record<string, string>;
  for (const prop of COPIED) ms[prop as string] = (style as unknown as Record<string, string>)[prop as string];
  ms.position = "absolute";
  ms.visibility = "hidden";
  ms.top = "0";
  ms.left = "-9999px";
  ms.whiteSpace = isInput ? "nowrap" : "pre-wrap";
  ms.wordWrap = "break-word";
  ms.overflow = "hidden";

  mirror.textContent = el.value.slice(0, index);
  const marker = document.createElement("span");
  marker.textContent = el.value.slice(index) || ".";
  mirror.appendChild(marker);
  document.body.appendChild(mirror);

  const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.4 || 20;
  const result = {
    top: marker.offsetTop + (parseFloat(style.borderTopWidth) || 0) - el.scrollTop,
    left: marker.offsetLeft + (parseFloat(style.borderLeftWidth) || 0) - el.scrollLeft,
    height: lineHeight,
  };
  document.body.removeChild(mirror);
  return result;
}

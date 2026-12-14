function focusStyle(el) {
  const cs = getComputedStyle(el);
  return {
    outline: cs.outlineStyle + " " + cs.outlineWidth + " " + cs.outlineColor,
    shadow: cs.boxShadow,
    border: cs.borderTopColor + " " + cs.borderLeftColor,
    bg: cs.backgroundColor,
    color: cs.color,
    deco: cs.textDecorationLine,
  };
}

const FOLLOW_UPS = '[data-genui-question]:has(> ul[aria-label="Suggested follow-ups"])';
const FENCE = "[data-genui-fence]";
// GenUI's reply frame contains a height wrapper and the rendered UI roots.
const ROOTS = "> [data-bb-image-preview-ignore] > div:first-child > div:only-child";
// A top-level Card has one inner div, optionally starting with its heading.
const CARD_FOLLOW_UPS = '> div:only-child > [data-genui-question]:last-child:is(:first-child, h3:first-child + *) > ul[aria-label="Suggested follow-ups"]';

export function hideInlineFollowUps(): () => void {
  const style = document.createElement("style");
  // Hide the controls in mixed blocks. Collapse a standalone FollowUps fence
  // or card as well so it doesn't leave an empty heading or source footer.
  style.textContent = `
    ${FENCE} ${FOLLOW_UPS},
    ${FENCE} ${ROOTS} > section:has(${CARD_FOLLOW_UPS}),
    ${FENCE}:has(${ROOTS} > [data-genui-question]:only-child > ul[aria-label="Suggested follow-ups"]),
    ${FENCE}:has(${ROOTS} > section:only-child ${CARD_FOLLOW_UPS}) {
      display: none;
    }
  `;
  document.head.append(style);
  return () => style.remove();
}

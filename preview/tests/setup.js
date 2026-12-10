// happy-dom keeps some DOM classes on window only; OWL reads them from globalThis.
for (const k of ["DOMTokenList", "Element", "Node", "Text", "Comment", "CharacterData", "HTMLElement", "Event", "CustomEvent"]) {
    if (!globalThis[k] && window[k]) globalThis[k] = window[k];
}
if (!globalThis.DOMTokenList) globalThis.DOMTokenList = document.createElement("div").classList.constructor;

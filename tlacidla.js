/* Tlačidlá: farba sa rozleje v kruhu z miesta, kde kurzor vošiel (alebo odišiel),
   a tlačidlo sa jemne pritiahne ku kurzoru. Štýl je v site.css (.btn::before). */
(function () {
  if (!window.matchMedia || !window.matchMedia("(hover: hover)").matches) return;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SEL = ".btn, .team__arrow, .key";

  function spot(el, e) {
    var r = el.getBoundingClientRect();
    el.style.setProperty("--mx", (e.clientX - r.left) + "px");
    el.style.setProperty("--my", (e.clientY - r.top) + "px");
  }
  function pullable(el) { return !calm && !el.classList.contains("key") && !el.disabled && el.getAttribute("aria-disabled") !== "true"; }

  document.addEventListener("pointerover", function (e) {
    if (e.pointerType !== "mouse") return;
    var el = e.target.closest && e.target.closest(SEL);
    if (!el || el.contains(e.relatedTarget)) return;
    spot(el, e);
  });
  document.addEventListener("pointerout", function (e) {
    if (e.pointerType !== "mouse") return;
    var el = e.target.closest && e.target.closest(SEL);
    if (!el || el.contains(e.relatedTarget)) return;
    spot(el, e);
    el.style.translate = "";
  });
  document.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse") return;
    var el = e.target.closest && e.target.closest(SEL);
    if (!el || !pullable(el)) return;
    var r = el.getBoundingClientRect();
    var dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    el.style.translate = (dx * 0.1).toFixed(1) + "px " + (dy * 0.18).toFixed(1) + "px";
  }, { passive: true });
})();

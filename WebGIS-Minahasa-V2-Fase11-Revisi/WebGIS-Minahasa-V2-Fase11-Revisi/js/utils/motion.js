const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function animateNumbers(nodes) {
    if (reducedMotion()) return;
    for (const node of nodes) {
        const value = Number(node.textContent);
        if (!Number.isFinite(value)) continue;
        node.setAttribute("aria-label", String(value));
        const start = performance.now();

        function tick(now) {
            if (!node.isConnected) return;
            const progress = Math.min(1, (now - start) / 850);
            node.textContent = Math.round(value * (1 - (1 - progress) ** 3));
            if (progress < 1) requestAnimationFrame(tick);
        }

        requestAnimationFrame(tick);
    }
}

export function revealSections(nodes, onReveal) {
    if (reducedMotion() || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
        for (const { isIntersecting, target } of entries) {
            if (!isIntersecting) continue;
            target.classList.add("reveal-in");
            observer.unobserve(target);
            onReveal?.(target);
        }
    }, { threshold: .08 });
    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
}

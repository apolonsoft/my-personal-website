export type MermaidRenderError = {
	diagram: number;
	message: string;
};

type MermaidApi = typeof import("mermaid")["default"];

let mermaidPromise: Promise<MermaidApi> | null = null;
let renderSeq = 0;

function loadMermaid(): Promise<MermaidApi> {
	if (!mermaidPromise) {
		mermaidPromise = import("mermaid")
			.then(({ default: mermaid }) => {
				mermaid.initialize({
					startOnLoad: false,
					securityLevel: "strict",
					suppressErrorRendering: true,
					theme: "base",
					themeVariables: {
						background: "#ffffff",
						primaryColor: "#f8f8f2",
						primaryTextColor: "#1a1a1a",
						primaryBorderColor: "#1a1a1a",
						lineColor: "#1a1a1a",
						textColor: "#1a1a1a",
						secondaryColor: "#bedbff",
						secondaryTextColor: "#1a1a1a",
						secondaryBorderColor: "#1a1a1a",
						tertiaryColor: "#a4f4cf",
						tertiaryTextColor: "#1a1a1a",
						tertiaryBorderColor: "#1a1a1a",
						clusterBkg: "#f8f8f2",
						clusterBorder: "#1a1a1a",
						edgeLabelBackground: "#ffffff",
						mainBkg: "#f8f8f2",
						nodeBorder: "#1a1a1a",
						fontFamily:
							'-apple-system, BlinkMacSystemFont, "Inter", "Helvetica Neue", Arial, sans-serif',
						fontSize: "15px",
					},
				});
				return mermaid;
			})
			.catch((error) => {
				// Allow retrying after a transient chunk load failure
				mermaidPromise = null;
				throw error;
			});
	}
	return mermaidPromise;
}

function applyIntrinsicSvgWidth(container: HTMLElement): void {
	const svgEl = container.querySelector("svg");
	if (!svgEl) return;

	let vbWidth = svgEl.viewBox?.baseVal?.width ?? 0;
	if (!(vbWidth > 0)) {
		const rawViewBox = svgEl.getAttribute("viewBox");
		const parsedWidth = rawViewBox ? Number(rawViewBox.trim().split(/[\s,]+/)[2]) : 0;
		if (Number.isFinite(parsedWidth) && parsedWidth > 0) {
			vbWidth = parsedWidth;
		}
	}

	if (vbWidth > 0) {
		svgEl.style.width = `${Math.ceil(vbWidth)}px`;
		svgEl.style.maxWidth = "none";
		svgEl.style.height = "auto";
	}
}

export async function renderMermaidDiagrams(
	root: ParentNode,
	options?: { signal?: AbortSignal },
): Promise<MermaidRenderError[]> {
	if (options?.signal?.aborted) {
		return [];
	}

	const containers = Array.from(
		root.querySelectorAll<HTMLElement>(".mermaid-diagram:not([data-mermaid-rendered])"),
	);
	if (containers.length === 0) {
		return [];
	}

	const mermaid = await loadMermaid();
	if (options?.signal?.aborted) {
		return [];
	}

	const errors: MermaidRenderError[] = [];

	for (const [index, container] of containers.entries()) {
		if (options?.signal?.aborted) {
			return errors;
		}

		const source = container.querySelector("code")?.textContent?.trim() ?? "";
		if (!source) {
			continue;
		}

		const id = `mermaid-svg-${++renderSeq}`;
		try {
			const { svg, bindFunctions } = await mermaid.render(id, source);
			if (options?.signal?.aborted) {
				return errors;
			}
			if (!container.isConnected) {
				continue;
			}

			container.innerHTML = svg;
			container.dataset.mermaidRendered = "true";
			applyIntrinsicSvgWidth(container);
			bindFunctions?.(container);
		} catch (error) {
			document.getElementById(id)?.remove();
			document.getElementById(`d${id}`)?.remove();
			if (options?.signal?.aborted) {
				return errors;
			}

			const message =
				error instanceof Error && error.message.trim()
					? error.message.trim()
					: "Invalid Mermaid syntax.";
			errors.push({ diagram: index + 1, message });
		}
	}

	return errors;
}

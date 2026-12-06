export function resolveHudDocument(config?: {
	documentLike?: Document;
}): Document | null {
	if (config?.documentLike) {
		return config.documentLike;
	}

	if (typeof document === 'undefined') {
		return null;
	}

	return document;
}

export function ensureHudRootElement(config: {
	activeDocument: Document;
	rootId: string;
	rootClassName: string;
}): HTMLElement | null {
	const existing = config.activeDocument.getElementById(config.rootId);
	if (existing) {
		existing.classList.add(config.rootClassName);
		return existing;
	}

	if (!config.activeDocument.body) {
		return null;
	}

	const root = config.activeDocument.createElement('div');
	root.id = config.rootId;
	root.classList.add(config.rootClassName);
	config.activeDocument.body.appendChild(root);
	return root;
}

export function toImageElement(
	candidate: HTMLElement | null,
): HTMLImageElement | null {
	if (!candidate) {
		return null;
	}

	if (candidate.tagName.toLowerCase() !== 'img') {
		return null;
	}

	return candidate as HTMLImageElement;
}

export function ensureHudIconElement(config: {
	activeDocument: Document;
	root: HTMLElement;
	iconId: string;
	iconClassName: string;
	assetUrl: string;
}): HTMLImageElement {
	const existing = toImageElement(
		config.activeDocument.getElementById(config.iconId),
	);
	if (existing) {
		existing.classList.add(config.iconClassName);
		existing.alt = '';
		existing.decoding = 'async';
		existing.src = config.assetUrl;
		return existing;
	}

	const icon = config.activeDocument.createElement('img');
	icon.id = config.iconId;
	icon.classList.add(config.iconClassName);
	icon.alt = '';
	icon.decoding = 'async';
	icon.src = config.assetUrl;
	config.root.appendChild(icon);
	return icon;
}

export function bindHudRootTextContent(config: {
	root: HTMLElement;
	getText: () => string;
	setText: (text: string) => void;
}): void {
	try {
		Object.defineProperty(config.root, 'textContent', {
			configurable: true,
			enumerable: true,
			get: () => config.getText(),
			set: (value: string | null) => {
				config.setText(value ?? '');
			},
		});
	} catch {
		// Fallback for environments where textContent cannot be redefined.
	}
}

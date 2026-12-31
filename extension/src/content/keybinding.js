const registerKeyBinding = async (tabId, useHistory) => {
    let [shortcut, enabled] = await Promise.all([getKeyBinding(), getKeyBindingEnabled()]);
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        if (changes[LOCAL_STORAGE_KEY_KEYBINDING])
            shortcut = changes[LOCAL_STORAGE_KEY_KEYBINDING].newValue ?? DEFAULT_KEYBINDING;
        if (changes[LOCAL_STORAGE_KEY_KEYBINDING_ENABLED])
            enabled = changes[LOCAL_STORAGE_KEY_KEYBINDING_ENABLED].newValue !== false;
    });
    document.addEventListener('keydown', (event) => {
        if (!enabled || !event.isTrusted || event.repeat || event.getModifierState('AltGraph'))
            return;
        if (event.metaKey === Boolean(shortcut.meta) &&
            event.ctrlKey === Boolean(shortcut.ctrl) &&
            event.altKey === Boolean(shortcut.alt) &&
            event.shiftKey === Boolean(shortcut.shift) &&
            shortcutKey(event) === shortcut.key) {
            log.dbg(`Shell shortcut activated: tabId=${tabId}.`);
            event.preventDefault();
            showShell(tabId, useHistory);
        }
    });
};

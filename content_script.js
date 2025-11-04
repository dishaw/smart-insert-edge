// --- 全局变量 ---
let db = {};
let currentInput = null;
let iframeContainer = null;
let hideTimeout = null;
// 用于保存当前元素的选择状态（以便在 iframe 点击后恢复）
let savedRange = null; // for contenteditable
let savedInputSelection = null; // for input/textarea {start, end}

// --- 初始化 ---
chrome.storage.local.get('smartInsertDB', (result) => { db = result.smartInsertDB || {}; });
chrome.storage.onChanged.addListener((changes) => {
    if (changes.smartInsertDB) { db = changes.smartInsertDB.newValue || {}; }
});

// --- 核心功能 ---
function showDropdown(inputElement) {
    if (Object.keys(db).length === 0) return;
    if (iframeContainer) hideDropdown(true);
    currentInput = inputElement;
    // 保存当前选择状态，以便点击 iframe 后能恢复光标位置
    savedRange = null;
    savedInputSelection = null;
    try {
        if (currentInput.tagName === 'INPUT' || currentInput.tagName === 'TEXTAREA') {
            savedInputSelection = { start: currentInput.selectionStart || 0, end: currentInput.selectionEnd || 0 };
        } else {
            const sel = window.getSelection && window.getSelection();
            if (sel && sel.rangeCount > 0) savedRange = sel.getRangeAt(0).cloneRange();
        }
    } catch (e) {
        // 某些元素可能抛出异常，忽略并继续
        console.warn('保存选择状态失败：', e);
        savedRange = null;
        savedInputSelection = null;
    }
    
    iframeContainer = document.createElement('div');
    iframeContainer.id = 'si-iframe-container';
    const iframe = document.createElement('iframe');
    iframe.src = chrome.runtime.getURL('dropdown.html');
    iframe.style.cssText = 'width: 100%; height: 100%; border: none;';
    
    iframe.onload = () => {
        iframe.contentWindow.postMessage({
            action: 'initData',
            db: db,
            query: currentInput ? getElementText(currentInput) : ''
        }, '*');
    };
    
    iframeContainer.appendChild(iframe);
    document.body.appendChild(iframeContainer);

    positionDropdown();
    window.addEventListener('resize', positionDropdown);
    window.addEventListener('scroll', positionDropdown, true);
}

function positionDropdown() {
    if (!iframeContainer || !currentInput) return;
    const rect = currentInput.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) { hideDropdown(true); return; }
    
    // --- 核心改动在这里 ---
    // 计算理想的高度
    const itemHeight = 34; // 估算的每个列表项的高度
    const manageButtonHeight = 38; // 估算的底部管理按钮的高度
    const dbSize = Object.keys(db).length; // 获取数据库中的条目总数
    
    // 计算列表部分的高度，最多显示10行
    const listHeight = Math.min(dbSize, 10) * itemHeight;

    // 最终高度 = 列表高度 + 按钮高度 (如果列表为空，则只显示按钮高度，但我们可以设置一个最小高度)
    const totalHeight = listHeight > 0 ? listHeight + manageButtonHeight : 80; // 如果列表为空，给个较小的高度

    iframeContainer.style.left = `${rect.left + window.scrollX}px`;
    iframeContainer.style.top = `${rect.bottom + window.scrollY + 2}px`;
    iframeContainer.style.width = `${Math.max(rect.width, 250)}px`;
    // 使用我们动态计算出的高度
    iframeContainer.style.height = `${totalHeight}px`; 
}

function hideDropdown(immediate = false) {
    if (hideTimeout) clearTimeout(hideTimeout);
    const performHide = () => {
        if (iframeContainer) {
            window.removeEventListener('resize', positionDropdown);
            window.removeEventListener('scroll', positionDropdown, true);
            iframeContainer.remove();
            iframeContainer = null;
            currentInput = null;
            savedRange = null;
            savedInputSelection = null;
        }
    };
    if (immediate) performHide();
    else hideTimeout = setTimeout(performHide, 200);
}

// 返回元素的文本值（兼容 input/textarea 和 contenteditable）
function getElementText(el) {
    if (!el) return '';
    const tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return el.value || '';
    if (el.isContentEditable) return el.innerText || el.textContent || '';
    const ce = el.closest && el.closest('[contenteditable]');
    if (ce && ce.isContentEditable) return ce.innerText || ce.textContent || '';
    return '';
}

// 向元素插入文本（保留光标/选择行为），兼容 input/textarea 和 contenteditable
function insertTextToElement(el, text) {
    if (!el) return;
    const tag = el.tagName;
    try {
        if (tag === 'INPUT' || tag === 'TEXTAREA') {
            // 如果之前保存了 selection，则优先使用
            const start = (savedInputSelection && typeof savedInputSelection.start === 'number') ? savedInputSelection.start : (el.selectionStart || 0);
            const end = (savedInputSelection && typeof savedInputSelection.end === 'number') ? savedInputSelection.end : (el.selectionEnd || 0);
            const newVal = (el.value || '').slice(0, start) + text + (el.value || '').slice(end);
            el.value = newVal;
            const pos = start + text.length;
            el.setSelectionRange(pos, pos);
            el.focus();
            el.dispatchEvent(new Event('input', { bubbles: true }));
            // 清除保存的输入选择
            savedInputSelection = null;
            return;
        }

        const editable = el.isContentEditable ? el : (el.closest ? el.closest('[contenteditable]') : null);
        if (editable && editable.isContentEditable) {
            // 恢复之前保存的 Range（如果存在），然后聚焦并插入
            try {
                editable.focus();
                const sel = window.getSelection();
                if (savedRange && sel) {
                    sel.removeAllRanges();
                    sel.addRange(savedRange);
                    savedRange = null; // 只使用一次
                }

                // 如果是 Lexical 编辑器（data-lexical-editor），优先触发 beforeinput，以便编辑器内部处理插入
                const isLexical = (editable.getAttribute && editable.getAttribute('data-lexical-editor') === 'true') || !!editable.querySelector('[data-lexical-editor="true"]');
                if (isLexical) {
                    try {
                        // dispatch a beforeinput InputEvent which Lexical listens to
                        const ie = new InputEvent('beforeinput', { inputType: 'insertText', data: text, bubbles: true, cancelable: true });
                        editable.dispatchEvent(ie);
                        // also dispatch a generic input event to ensure listeners react
                        editable.dispatchEvent(new Event('input', { bubbles: true }));
                    } catch (e) {
                        console.warn('beforeinput 触发失败，回退至 Range 插入：', e);
                        // fallback to DOM Range insertion below
                        const sel2 = window.getSelection();
                        if (sel2 && sel2.rangeCount > 0) {
                            const range = sel2.getRangeAt(0);
                            range.deleteContents();
                            const node = document.createTextNode(text);
                            range.insertNode(node);
                            range.setStartAfter(node);
                            range.setEndAfter(node);
                            sel2.removeAllRanges();
                            sel2.addRange(range);
                        } else {
                            document.execCommand('insertText', false, text);
                        }
                    }
                } else {
                    const sel2 = window.getSelection();
                    if (sel2 && sel2.rangeCount > 0) {
                        const range = sel2.getRangeAt(0);
                        range.deleteContents();
                        const node = document.createTextNode(text);
                        range.insertNode(node);
                        range.setStartAfter(node);
                        range.setEndAfter(node);
                        sel2.removeAllRanges();
                        sel2.addRange(range);
                    } else {
                        document.execCommand('insertText', false, text);
                    }
                }
            } catch (e) {
                console.error('contenteditable 插入恢复失败，回退使用 execCommand：', e);
                try { document.execCommand('insertText', false, text); } catch (e2) {}
            }
            editable.dispatchEvent(new Event('input', { bubbles: true }));
            return;
        }
    } catch (e) {
        console.error('插入文本时出错：', e);
    }
}

// --- 事件监听 ---
document.addEventListener('dblclick', (event) => {
    const target = event.target;
    // 支持：input（非密码/checkbox/radio）、textarea，以及 contenteditable 元素或其子节点
    let editableEl = null;
    if (target.tagName === 'INPUT' && target.type !== 'password' && !target.readOnly && target.type !== 'checkbox' && target.type !== 'radio') editableEl = target;
    else if (target.tagName === 'TEXTAREA' && !target.readOnly) editableEl = target;
    else {
        const ce = target.closest && target.closest('[contenteditable]');
        if (ce && ce.isContentEditable) editableEl = ce;
        else if (target.isContentEditable) editableEl = target;
    }
    if (editableEl) showDropdown(editableEl);
}, true);

document.addEventListener('mousedown', (event) => {
    if (iframeContainer && !iframeContainer.contains(event.target) && event.target !== currentInput) {
        hideDropdown();
    }
}, true);

// !! 核心改动 !!
// 监听来自所有地方的 postMessage 事件
window.addEventListener('message', (event) => {
    // 验证消息是否来自我们自己的 iframe
    if (!iframeContainer || event.source !== iframeContainer.querySelector('iframe').contentWindow) {
        return; // 如果不是，则忽略
    }

    const request = event.data;
    // 检查是否是我们的插入文本请求
    if (request && request.action === 'smartInsert-insertText') {
        console.log('收到插入请求, currentInput=', currentInput, 'savedInputSelection=', savedInputSelection, 'savedRange=', savedRange);
        if (currentInput) {
            // 等一个小延时，给浏览器与 iframe 交互留出时间以便焦点能正确恢复
            setTimeout(() => {
                insertTextToElement(currentInput, request.text);
                // 隐藏下拉菜单
                hideDropdown(true);
            }, 25);
        } else {
            console.warn('未找到 currentInput，无法插入文本');
        }
    }
});

console.log("智能填充内容脚本(最终双向通信版)已加载。");
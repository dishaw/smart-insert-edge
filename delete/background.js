// 当扩展被安装或更新时运行
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "smartInsert",
    title: "智能插入",
    // --- MODIFIED SECTION START ---
    // 修改 contexts，使其在选中文本时 和 在可编辑区域（输入框等）都显示
    contexts: ["selection", "editable"] 
    // --- MODIFIED SECTION END ---
  });
});

// 监听右键菜单的点击事件
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "smartInsert") {
    
    // --- MODIFIED SECTION START ---
    // 判断是否存在选中的文本
    // 如果 info.selectionText 存在，就使用它；否则，使用空字符串
    const selectedText = info.selectionText || ""; 
    // --- MODIFIED SECTION END ---

    // 打开我们的程序面板 (main.html)
    // 即使 selectedText 为空，encodeURIComponent('') 也是安全的
    const panelUrl = chrome.runtime.getURL(`main.html?query=${encodeURIComponent(selectedText)}&tabId=${tab.id}`);
    
    chrome.windows.create({
      url: panelUrl,
      type: "popup", // 创建一个简洁的弹出窗口
      width: 500,
      height: 400
    });
  }
});
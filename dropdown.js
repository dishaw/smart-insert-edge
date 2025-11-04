document.addEventListener('DOMContentLoaded', () => {
    const resultsList = document.getElementById('results-list');
    // --- 新增：获取管理按钮元素 ---
    const manageButton = document.getElementById('manage-button');

    let db = {};
    let fuse;

    const updateFuse = () => { /* ... (此函数无变化) ... */
        const searchList = Object.keys(db).map(key => ({ originalKey: key, value: db[key] }));
        fuse = new Fuse(searchList, { keys: ['originalKey', 'value'], includeScore: true, threshold: 0.5 });
    };

    const renderResults = (query) => { /* ... (此函数无变化) ... */
        resultsList.innerHTML = '';
        let choices = [];
        if (query && query.trim() !== '') {
            choices = fuse.search(query).map(result => result.item.originalKey);
        } else {
            choices = Object.keys(db).sort();
        }

        if (choices.length === 0) {
            resultsList.innerHTML = '<li class="no-results">无匹配项</li>';
            return;
        }

        choices.slice(0, 50).forEach(key => {
            const li = document.createElement('li');
            li.innerHTML = `<span class="key">${key}</span><span class="value">${db[key]}</span>`;
            // 使用 click 而不是 mousedown，避免过早阻止默认行为或影响焦点恢复
            li.addEventListener('click', (e) => {
                // 不 preventDefault，让浏览器正常处理焦点切换（content_script 会恢复并插入）
                window.parent.postMessage({
                    action: 'smartInsert-insertText',
                    text: db[key]
                }, '*');
            });
            resultsList.appendChild(li);
        });
    };
    
    // 监听来自 content_script 的初始化数据 (无变化)
    window.addEventListener('message', (event) => {
        const data = event.data;
        if (data && data.action === 'initData') {
            db = data.db;
            updateFuse();
            renderResults(data.query);
        }
    });

    // --- 新增：为管理按钮添加点击事件 ---
    manageButton.addEventListener('click', () => {
        // 这是浏览器扩展的标准API，用于打开在 manifest.json 中定义的选项页面
        chrome.runtime.openOptionsPage();
    });
});
document.addEventListener('DOMContentLoaded', () => {
    // --- DOM 元素获取 (无变化) ---
    const searchView = document.getElementById('search-view');
    const manageView = document.getElementById('manage-view');
    const searchBox = document.getElementById('search-box');
    const resultsList = document.getElementById('results');
    const dataList = document.getElementById('data-list');
    
    // 按钮 (无变化)
    const confirmBtn = document.getElementById('confirm-btn');
    const manageBtn = document.getElementById('manage-btn');
    const addBtn = document.getElementById('add-btn');
    const editBtn = document.getElementById('edit-btn');
    const deleteBtn = document.getElementById('delete-btn');
    const backBtn = document.getElementById('back-btn');

    // --- 全局变量 (无变化) ---
    let db = {};
    let fuse;
    let currentTabId;
    let selectedResultKey = null;

    // --- 数据存储函数 (无变化) ---
    const loadData = async () => {
        const result = await chrome.storage.local.get('smartInsertDB');
        db = result.smartInsertDB || { "示例键": "这是一个示例值" };
        updateFuse();
    };

    const saveData = async () => {
        await chrome.storage.local.set({ smartInsertDB: db });
        updateFuse();
    };
    
    // --- MODIFIED SECTION START ---
    // 这个函数是本次修改的核心
    const updateFuse = () => {
        // 1. 将 db 对象转换为一个包含键和值的对象数组
        const searchList = Object.keys(db).map(key => ({
            originalKey: key, // 键
            value: db[key]      // 值
        }));

        // 2. 配置 Fuse.js，告诉它要搜索 'originalKey' 和 'value' 这两个属性
        const options = {
            keys: ['originalKey', 'value'], 
            includeScore: true,
            threshold: 0.4 // 匹配阈值，可以调整
        };

        // 3. 用新的数据结构和配置创建 Fuse 实例
        fuse = new Fuse(searchList, options);
    };
    // --- MODIFIED SECTION END ---


    // --- 界面更新函数 (有少量修改) ---
    const updateResults = () => {
        const query = searchBox.value;
        resultsList.innerHTML = '';
        selectedResultKey = null;

        let choices = [];
        if (query) {
            // --- MODIFIED SECTION START ---
            // 搜索结果的 `item` 现在是一个对象 { originalKey: '...', value: '...' }
            // 我们需要从中提取出 originalKey
            choices = fuse.search(query).map(result => result.item.originalKey);
            // --- MODIFIED SECTION END ---
        } else {
            choices = Object.keys(db);
        }

        if (choices.length > 0) {
            // 这部分逻辑不变，因为 `choices` 数组里仍然是 key 的列表
            choices.forEach(key => {
                const li = document.createElement('li');
                li.textContent = `${key} -> ${db[key]}`;
                li.dataset.key = key;
                li.addEventListener('click', () => {
                    selectListItem(li);
                });
                li.addEventListener('dblclick', confirmSelection);
                resultsList.appendChild(li);
            });
            selectListItem(resultsList.firstChild);
        } else {
            resultsList.innerHTML = '<li>未找到匹配项</li>';
        }
    };
    
    // (后面的所有函数都保持不变)
    
    const selectListItem = (li) => {
        document.querySelectorAll('#results li').forEach(item => item.classList.remove('selected'));
        if (li) {
            li.classList.add('selected');
            selectedResultKey = li.dataset.key;
        }
    };
    
    const updateManageList = () => {
        dataList.innerHTML = '';
        for (const key in db) {
            const option = document.createElement('option');
            option.value = key;
            option.textContent = `${key} -> ${db[key]}`;
            dataList.appendChild(option);
        }
    };

    const confirmSelection = () => {
        if (!selectedResultKey || !db[selectedResultKey]) return;
        const valueToInsert = db[selectedResultKey];
        
        chrome.tabs.sendMessage(currentTabId, {
            action: "insertText",
            text: valueToInsert
        }, (response) => {
            if (chrome.runtime.lastError) {
                console.error(chrome.runtime.lastError.message);
            } else if (response && response.status === 'success') {
                window.close();
            }
        });
    };

    searchBox.addEventListener('input', updateResults);
    confirmBtn.addEventListener('click', confirmSelection);
    
    manageBtn.addEventListener('click', () => {
        searchView.classList.add('hidden');
        manageView.classList.remove('hidden');
        updateManageList();
    });

    backBtn.addEventListener('click', () => {
        manageView.classList.add('hidden');
        searchView.classList.remove('hidden');
        updateResults();
    });
    
    addBtn.addEventListener('click', async () => {
        const key = prompt("请输入键 (Key):");
        if (key && !db[key]) {
            const value = prompt(`请输入 "${key}" 对应的值 (Value):`);
            if (value) {
                db[key] = value;
                await saveData();
                updateManageList();
            }
        } else if (key) {
            alert("该键已存在！");
        }
    });

    editBtn.addEventListener('click', async () => {
        const key = dataList.value;
        if (!key) return alert("请先选择一个项目！");
        
        const newValue = prompt(`请输入 "${key}" 的新值:`, db[key]);
        if (newValue !== null) {
            db[key] = newValue;
            await saveData();
            updateManageList();
        }
    });
    
    deleteBtn.addEventListener('click', async () => {
        const key = dataList.value;
        if (!key) return alert("请先选择一个项目！");

        if (confirm(`确定要删除 "${key}" 吗?`)) {
            delete db[key];
            await saveData();
            updateManageList();
        }
    });

    const init = async () => {
        const params = new URLSearchParams(window.location.search);
        const query = params.get('query') || '';
        currentTabId = parseInt(params.get('tabId'));

        searchBox.value = query;
        await loadData();
        updateResults();
        searchBox.focus();
        searchBox.select();
    };

    init();
});
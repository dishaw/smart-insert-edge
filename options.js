document.addEventListener('DOMContentLoaded', () => {
    const dataList = document.getElementById('data-list');
    const keyInput = document.getElementById('key-input');
    const valueInput = document.getElementById('value-input');
    const saveBtn = document.getElementById('save-btn');
    const editBtn = document.getElementById('edit-btn');
    const deleteBtn = document.getElementById('delete-btn');
    const clearBtn = document.getElementById('clear-btn');
    const exportBtn = document.getElementById('export-btn');
    const importBtn = document.getElementById('import-btn');
    const importFileInput = document.getElementById('import-file');
    const formTitle = document.getElementById('form-title');

    let db = {};
    let editingKey = null;

    const loadData = async () => {
        const result = await chrome.storage.local.get('smartInsertDB');
        db = result.smartInsertDB || { "示例键": "这是一个示例值，请删除或修改" };
        renderList();
    };

    const saveData = async () => {
        await chrome.storage.local.set({ smartInsertDB: db });
        renderList();
    };

    const exportData = () => {
        const keys = Object.keys(db);
        if (keys.length === 0) {
            alert('没有条目可导出。');
            return;
        }

        const payload = {
            exportedAt: new Date().toISOString(),
            data: db
        };

        const json = JSON.stringify(payload, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `smart-insert-export-${timestamp}.json`;

        // Create a temporary link to trigger download
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    const renderList = () => {
        dataList.innerHTML = '';
        const sortedKeys = Object.keys(db).sort();
        sortedKeys.forEach(key => {
            const option = document.createElement('option');
            option.value = key;
            option.textContent = `${key} -> ${db[key]}`;
            dataList.appendChild(option);
        });
    };

    const clearForm = () => {
        keyInput.value = '';
        valueInput.value = '';
        keyInput.disabled = false;
        formTitle.textContent = '添加新条目';
        editingKey = null;
    };

    saveBtn.addEventListener('click', async () => {
        const key = editingKey || keyInput.value.trim();
        const value = valueInput.value.trim();

        if (!key || !value) {
            alert('名称和值都不能为空！');
            return;
        }

        if (!editingKey && db[key]) {
            alert('该名称已存在，请使用其他名称。');
            return;
        }

        db[key] = value;
        await saveData();
        clearForm();
    });

    editBtn.addEventListener('click', () => {
        const selectedKey = dataList.value;
        if (!selectedKey) return;

        keyInput.value = selectedKey;
        valueInput.value = db[selectedKey];
        keyInput.disabled = true;
        formTitle.textContent = '修改条目';
        editingKey = selectedKey;
    });

    deleteBtn.addEventListener('click', async () => {
        const selectedKey = dataList.value;
        if (!selectedKey) return;

        if (confirm(`确定要删除 "${selectedKey}" 吗?`)) {
            delete db[selectedKey];
            await saveData();
            clearForm();
        }
    });

    clearBtn.addEventListener('click', clearForm);
    exportBtn.addEventListener('click', exportData);
    // Import logic: allow selecting a JSON file, parse and merge or overwrite
    importBtn.addEventListener('click', () => {
        importFileInput.value = null; // reset
        importFileInput.click();
    });

    importFileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (ev) => {
            try {
                const text = ev.target.result;
                const parsed = JSON.parse(text);

                // Support both { exportedAt, data } and raw object formats
                const importedData = (parsed && parsed.data && typeof parsed.data === 'object') ? parsed.data : parsed;

                if (!importedData || typeof importedData !== 'object') {
                    alert('导入文件格式不正确：未找到 data 对象');
                    return;
                }

                const importedKeys = Object.keys(importedData);
                if (importedKeys.length === 0) {
                    alert('导入文件中没有可用条目。');
                    return;
                }

                const doMerge = confirm('按 确定 = 合并导入（不会覆盖已存在的键）；按 取消 = 覆盖现有所有条目（请先备份）。');

                if (doMerge) {
                    // Merge: only add keys that do not already exist
                    importedKeys.forEach(k => {
                        if (!Object.prototype.hasOwnProperty.call(db, k)) {
                            db[k] = String(importedData[k]);
                        }
                    });
                } else {
                    // Overwrite entirely
                    const newDb = {};
                    importedKeys.forEach(k => {
                        newDb[k] = String(importedData[k]);
                    });
                    db = newDb;
                }

                await saveData();
                alert(`导入成功，已处理 ${importedKeys.length} 个键。`);
                clearForm();
            } catch (err) {
                console.error('导入失败：', err);
                alert('导入失败：无法解析 JSON 文件。');
            }
        };

        reader.onerror = () => {
            alert('读取文件时出错。');
        };

        reader.readAsText(file, 'utf-8');
    });

    loadData();
});
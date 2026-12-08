import { api } from '../lib/api.js';
import { openTaskForm } from './modals/task-form.js';

// No.9 スケジュール タスク一覧（画面詳細設計書「マイページ・企業管理・スケジュール」v0.4 7章）。
// 一覧は API-32、登録は API-33、変更は API-34（全項目の置き換え）。
// 初期表示は「すべて」で、未完了を上・完了済みを下に表示する（確定）。
// 並び順（未完了の期限切れを最上位、続いて期限の近い順）は API-32 側の決まり。
export default async function init() {
    const list = document.getElementById('task-list');
    let filter = 'all'; // all / open / done
    let current = [];

    function todayJst() {
        const parts = new Intl.DateTimeFormat('ja-JP', {
            timeZone: 'Asia/Tokyo',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(new Date());
        const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
        return `${get('year')}-${get('month')}-${get('day')}`;
    }

    function addDays(dateStr, days) {
        const [y, m, d] = dateStr.split('-').map(Number);
        const t = new Date(Date.UTC(y, m - 1, d) + days * 86400000);
        const pad = (n) => String(n).padStart(2, '0');
        return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
    }

    let loadSeq = 0;

    // 読み込み中は、一覧の中に1行で示す（枠は先に出ている）
    function renderLoading() {
        list.replaceChildren();
        const item = document.createElement('li');
        item.className = 'py-6 text-center text-sm text-slate-500';
        item.textContent = '読み込み中…';
        list.append(item);
    }

    async function load() {
        const seq = ++loadSeq;
        renderLoading();
        let tasks;
        try {
            if (filter === 'open') {
                tasks = await api('/api/v1/tasks');
            } else {
                const all = await api('/api/v1/tasks?include_done=1');
                tasks = filter === 'done' ? all.filter((t) => t.is_done) : all;
            }
        } catch {
            if (seq === loadSeq) renderError();
            return;
        }
        if (seq !== loadSeq) return; // 先に始めた読み込みの結果は捨てる
        render(tasks);
    }

    // 取得に失敗したときは、空の一覧と区別して表示する（詳細設計書 第4章 No.3 の文言）
    function renderError() {
        current = [];
        list.replaceChildren();
        const item = document.createElement('li');
        item.className = 'py-6 text-center text-sm text-slate-500';
        item.textContent = '読み込めませんでした。再読み込みしてください';
        list.append(item);
    }

    function render(tasks) {
        current = tasks;
        list.replaceChildren();
        if (tasks.length === 0) {
            const item = document.createElement('li');
            item.className = 'py-6 text-center text-sm text-slate-500';
            item.textContent =
                filter === 'done'
                    ? '完了済みのタスクはありません'
                    : filter === 'open'
                      ? '未完了のタスクはありません'
                      : 'タスクはありません';
            list.append(item);
            return;
        }
        const today = todayJst();
        const soon = addDays(today, 3);
        tasks.forEach((task) => {
            const row = document.createElement('li');
            row.className = 'flex items-center gap-3 py-3';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'h-4 w-4 shrink-0 accent-[#1e3a8a]';
            checkbox.checked = task.is_done;
            checkbox.dataset.toggle = task.id;
            row.append(checkbox);

            const title = document.createElement('span');
            title.className = 'flex-1 text-sm text-slate-800';
            title.textContent = task.title;
            if (task.is_done) title.classList.add('line-through', 'text-slate-400');
            row.append(title);

            // 期限と強調（未完了のみ。期限当日は期限切れにしない）
            const due = document.createElement('span');
            due.className = 'text-xs text-slate-500';
            due.textContent = task.due_date.replaceAll('-', '/');
            if (!task.is_done && task.due_date < today) {
                due.textContent = `期限切れ ${task.due_date.replaceAll('-', '/')}`;
                due.classList.add('text-red-700');
            } else if (!task.is_done && task.due_date <= soon) {
                due.classList.add('text-red-700');
            }
            row.append(due);

            if (task.company_name) {
                const company = document.createElement('span');
                company.className = 'text-xs text-slate-500';
                company.textContent = `（${task.company_name}）`;
                row.append(company);
            }

            const edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600';
            edit.textContent = '編集';
            edit.addEventListener('click', () => openTaskForm({ task, onSaved: load }));
            row.append(edit);

            list.append(row);
        });
    }

    // API-32 と同じ決まりで並べる（未完了を前、完了を後ろ。それぞれ期限の昇順）。
    // 応答に created_at が無いため、同じ期限どうしは今の並びを保つ（sort は安定）
    function sortLikeApi(tasks) {
        return [...tasks].sort(
            (a, b) => Number(a.is_done) - Number(b.is_done) || a.due_date.localeCompare(b.due_date),
        );
    }

    // 完了チェックの切り替えは API-34（全項目の置き換え）で送る
    list.addEventListener('change', async (e) => {
        const checkbox = e.target.closest('[data-toggle]');
        if (!checkbox) return;
        const id = checkbox.dataset.toggle;
        const task = current.find((t) => t.id === id);
        if (!task) return;
        const next = checkbox.checked;
        try {
            await api(`/api/v1/tasks/${id}`, {
                method: 'PUT',
                body: {
                    title: task.title,
                    due_date: task.due_date,
                    is_done: next,
                    company_id: task.company_id ?? null,
                },
            });
        } catch {
            // 失敗したらチェックを元の状態に戻す（詳細設計書 第4章 No.9。取り直さない）
            checkbox.checked = !next;
            return;
        }
        // 成功したら取り直さず、手元の一覧を直して表示し直す（絞り込みに合わなくなったものは外す）
        task.is_done = next;
        const kept = current.filter((t) =>
            filter === 'open' ? !t.is_done : filter === 'done' ? t.is_done : true,
        );
        render(sortLikeApi(kept));
    });

    // 絞り込みボタンの選択状態をそろえる
    function markFilterButtons() {
        document.querySelectorAll('[data-filter]').forEach((btn) => {
            btn.className =
                btn.dataset.filter === filter
                    ? 'rounded-lg bg-brand-bg px-3 py-1.5 text-sm font-bold text-navy'
                    : 'rounded-lg px-3 py-1.5 text-sm text-slate-500';
        });
    }
    document.querySelectorAll('[data-filter]').forEach((btn) =>
        btn.addEventListener('click', () => {
            filter = btn.dataset.filter;
            markFilterButtons();
            load();
        }),
    );
    markFilterButtons();
    document.getElementById('btn-add-task')?.addEventListener('click', () =>
        openTaskForm({ onSaved: load }),
    );
    await load();
}

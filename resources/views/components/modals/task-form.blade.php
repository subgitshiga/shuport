{{-- M3 タスクの登録・編集モーダル（詳細設計書 第4章）。
     登録 API-33、変更 API-34。処理は resources/js/screens/modals/task-form.js。
     タスクの削除は「作らない」決定のため、削除ボタンは置かない（API-42）。 --}}
<div id="modal-task-form" class="fixed inset-0 z-30 overflow-y-auto bg-slate-900/50 p-4" hidden>
    <div class="mx-auto mt-10 w-full max-w-[480px] rounded-2xl bg-white px-6 py-6 shadow-xl">
        <h2 class="text-lg font-bold text-navy">タスク</h2>
        <p id="task-form-error" class="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" hidden></p>
        <form id="task-form" class="mt-4">
            <div>
                <label for="task-title" class="mb-2 block text-xs font-bold text-slate-600">タイトル</label>
                <input id="task-title" name="title" type="text" maxlength="50" required class="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand">
            </div>
            <div class="mt-4">
                <label for="task-due-date" class="mb-2 block text-xs font-bold text-slate-600">期限</label>
                <input id="task-due-date" name="due_date" type="date" required class="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand">
            </div>
            <div class="mt-4">
                <label for="task-company" class="mb-2 block text-xs font-bold text-slate-600">企業（任意）</label>
                <select id="task-company" name="company_id" class="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand">
                    <option value="">企業に紐づけない</option>
                </select>
            </div>
            <div class="mt-6 flex items-center gap-3">
                <button type="submit" class="rounded-xl bg-navy px-5 py-2.5 text-sm font-bold text-white shadow-sm disabled:opacity-60">保存する</button>
                <button type="button" data-close class="px-2 text-sm text-slate-500 hover:text-navy">閉じる</button>
            </div>
        </form>
    </div>
</div>

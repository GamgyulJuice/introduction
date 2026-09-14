import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;
const form = document.querySelector('#guestbook-form');
const entries = document.querySelector('#guestbook-entries');
const count = document.querySelector('#entry-count');
const status = document.querySelector('#form-status');
const submit = form.querySelector('button[type="submit"]');
const submitLabel = document.querySelector('#submit-label');
const nameInput = document.querySelector('#guest-name');
const messageInput = document.querySelector('#guest-message');
let editingId = null;
let currentUserId = null;

function setStatus(message = '', type = '') { status.textContent = message; status.className = `form-status ${type}`; }
function setSubmitting(isSubmitting) { submit.disabled = isSubmitting; submitLabel.textContent = isSubmitting ? '저장 중...' : editingId ? '수정 완료' : '방명록 남기기'; }
function formatDate(value) { return new Intl.DateTimeFormat('ko-KR', { month: '2-digit', day: '2-digit' }).format(new Date(value)); }
function render(notes, state = 'ready') {
  count.textContent = String(notes.length).padStart(2, '0');
  if (state === 'loading') { entries.innerHTML = '<p class="empty">방명록을 불러오는 중입니다.</p>'; return; }
  if (state === 'error') { entries.innerHTML = '<p class="empty">방명록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>'; return; }
  if (!notes.length) { entries.innerHTML = '<p class="empty">첫 번째 방명록을 남겨주세요.</p>'; return; }
  entries.innerHTML = notes.map(note => `<article class="entry"><span class="entry-name"></span><span class="entry-message"></span><time class="entry-date"></time>${note.user_id === currentUserId ? '<div class="entry-actions"><button type="button" data-action="edit">수정</button><button type="button" data-action="delete">삭제</button></div>' : ''}</article>`).join('');
  [...entries.querySelectorAll('.entry')].forEach((item, index) => { const note = notes[index]; item.dataset.id = note.id; item.dataset.name = note.name; item.dataset.message = note.message; item.querySelector('.entry-name').textContent = note.name; item.querySelector('.entry-message').textContent = note.message; item.querySelector('.entry-date').textContent = formatDate(note.created_at); });
}
async function ensureAnonymousSession() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) { currentUserId = session.user.id; return true; }
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) { console.error(error); setStatus('익명 인증을 시작하지 못했습니다. Supabase에서 Anonymous Sign-ins를 켜주세요.', 'error'); return false; }
  currentUserId = data.user.id; return true;
}
async function loadEntries() {
  if (!supabase) { render([], 'error'); setStatus('Supabase 환경 변수가 설정되지 않았습니다.', 'error'); return; }
  if (!await ensureAnonymousSession()) { render([], 'error'); return; }
  render([], 'loading'); const { data, error } = await supabase.from('guestbook_entries').select('id, user_id, name, message, created_at').order('created_at', { ascending: false });
  if (error) { console.error(error); render([], 'error'); return; } render(data);
}
form.addEventListener('submit', async event => {
  event.preventDefault(); if (!supabase) { setStatus('Supabase 연결 설정이 필요합니다.', 'error'); return; } if (!await ensureAnonymousSession()) return;
  const name = nameInput.value.trim(); const message = messageInput.value.trim(); if (!name || !message) return;
  setSubmitting(true); setStatus(); const request = editingId ? supabase.from('guestbook_entries').update({ name, message }).eq('id', editingId) : supabase.from('guestbook_entries').insert({ name, message }); const { error } = await request; setSubmitting(false);
  if (error) { console.error(error); setStatus('저장하지 못했습니다. 다시 시도해 주세요.', 'error'); return; }
  editingId = null; form.reset(); setStatus('방명록이 저장되었습니다.'); await loadEntries();
});
entries.addEventListener('click', async event => {
  const button = event.target.closest('button'); if (!button) return; const entry = button.closest('.entry');
  if (button.dataset.action === 'edit') { editingId = entry.dataset.id; nameInput.value = entry.dataset.name; messageInput.value = entry.dataset.message; submitLabel.textContent = '수정 완료'; setStatus('수정할 내용을 입력한 뒤 저장하세요.'); nameInput.focus(); return; }
  if (button.dataset.action === 'delete' && confirm('이 방명록을 삭제할까요?')) { const { error } = await supabase.from('guestbook_entries').delete().eq('id', entry.dataset.id); if (error) { console.error(error); setStatus('삭제하지 못했습니다. 다시 시도해 주세요.', 'error'); return; } setStatus('방명록을 삭제했습니다.'); await loadEntries(); }
});
loadEntries();

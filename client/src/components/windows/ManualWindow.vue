<template>
  <div v-if="visible" class="modal-overlay" @click.self="close">
    <div class="modal-container">
      <div class="modal-header">
        <span class="modal-title">
          <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-question.png" alt="" />
          Пользовательское руководство
        </span>
        <button @click="close" class="close-btn" aria-label="Закрыть">✕</button>
      </div>
      <div class="modal-body">
        <div class="content">
          <h3>Добро пожаловать!</h3>
          
          <h4>
            <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-chart-simple.png" alt="" />
            1. Статистика
          </h4>
          <p>Графики отображают личную активность за последние 14 дней. Таблицы лидеров показывают достижения всех пользователей за выбранный период. Здесь также вы можете просмотреть средний уровень прохождения голосовых уроков и общий рейтинг по выученным словам и грамматике. На этой странице вы также можете просматривать полученные достижения.</p>
          
          <h4>
            <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-user.png" alt="" />
            2. Личный кабинет
          </h4>
          <p>Настройка аккаунта и режимов обучения. Можно изменить имя, пароль и параметры изучения слов и грамматики.</p>
          
          <h4>
            <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-apple-books.png" alt="" />
            3. Тренировка слов
          </h4>
          <p>Выберите словарь и тренируйте слова в трёх режимах: перевод, множественный выбор, пары слов.</p>
          
          <h4>
            <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-dictionary-open.png" alt="" />
            4. Просмотр слов
          </h4>
          <p>Просмотр всех слов выбранного словаря и сброс прогресса изучения.</p>
          
          <h4>
            <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-books-medical.png" alt="" />
            5. Добавление словарей
          </h4>
          <p>Создание собственных словарей и добавление слов в словари.</p>
          
          <h4>
            <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-attribution-pencil.png" alt="" />
            6. Тренировка грамматики
          </h4>
          <p>Выберите урок, изучите теорию и выполняйте задания по сборке предложений из слов.</p>
           <h4>
            <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-attribution-pencil.png" alt="" />
            6. Разговорная практика
          </h4>
          <p>Выберите урок, прочтите, либо прослушайте текст к уроку, перескажите и ответьте на вопросы в двух форматах: в виде викторины и голосовой ответ.</p>
          <h4>7. Админ-панель</h4>
          <p>Управление уроками, заданиями и пользователями. Доступно только администратору.</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const visible = ref(false)

const open = () => {
  visible.value = true
}

const close = () => {
  visible.value = false
}

defineExpose({ open, close })
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.modal-container {
  width: 550px;
  max-height: 80vh;
  background: white;
  border-radius: 20px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
}

.modal-header {
  background: var(--modal-accent);
  padding: 14px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #000;
  font-weight: 600;
}

.modal-title {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.close-btn {
  background: none;
  border: none;
  color: #000;
  font-size: 20px;
  cursor: pointer;
  width: 30px;
  height: 30px;
  border-radius: 15px;
  transition: all 0.2s;
}

.close-btn:hover {
  background: rgba(0, 0, 0, 0.12);
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.content h3 {
  color: var(--text);
  margin-bottom: 15px;
  text-align: center;
}

.content h4 {
  color: var(--text);
  margin: 15px 0 8px;
  font-size: 16px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.content p {
  color: var(--text);
  line-height: 1.5;
  margin-bottom: 10px;
  font-size: 14px;
}
</style>
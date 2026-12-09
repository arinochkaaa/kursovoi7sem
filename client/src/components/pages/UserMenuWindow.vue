<template>
  <div class="student-shell paper-shell learning-shell">
    <header class="student-header">
      <div class="student-navigation">
        <div class="study-brand-group">
          <button type="button" class="study-brand" @click="openPage('today')" aria-label="VAVEnglish, главная">VAVEnglish</button>
          <div class="study-brand-bear"><BearFace still /></div>
        </div>
        <nav class="student-tabs" aria-label="Разделы обучения">
          <button v-for="item in sections" :key="item.id" type="button"
            :aria-current="activeGroup === item.id ? 'page' : undefined"
            @click="openPage(item.target || item.id)">{{ item.label }}</button>
        </nav>
        <div class="study-profile-tools">
          <button type="button" class="study-profile" :aria-current="activePage === 'profile' ? 'page' : undefined"
            aria-label="Открыть профиль" @click="openPage('profile')">
            <span class="study-brand-bear"><BearFace still /></span>
            <span class="header-rank">{{ rank(standings.self?.points) }}</span>
          </button>
          <StudyNotifications v-if="userId" :user-id="userId" :snapshot="notificationSnapshot" />
        </div>
      </div>
    </header>

    <main ref="content" class="student-content">
      <nav v-if="isProfilePage" class="paper-subnav profile-subnav" aria-label="Разделы профиля">
        <button v-for="tab in profileTabs" :key="tab.id" type="button" class="btn-outline"
          :aria-pressed="activePage === tab.id" @click="openPage(tab.id)">{{ tab.label }}</button>
      </nav>
      <nav v-if="activePage === 'settings'" class="paper-subnav" aria-label="Настройки">
        <button v-for="tab in settingsTabs" :key="tab.id" type="button" class="btn-outline"
          :aria-pressed="settingsTab === tab.id" @click="settingsTab = tab.id">{{ tab.label }}</button>
      </nav>
      <div v-if="activePage === 'settings'" class="profile-actions">
        <button v-if="settingsTab === 'account'" type="button" class="btn btn-outline" @click="manualWindowRef?.open()">Помощь</button>
        <p v-if="signOutError" role="status">{{ signOutError }}</p>
        <button type="button" class="btn btn-outline" :disabled="signingOut" @click="signOut">Выйти из аккаунта</button>
      </div>
      <nav v-if="activeGroup === 'study'" class="paper-subnav study-subnav" aria-label="Разделы обучения">
        <button v-for="item in studySections" :key="item.id" type="button" class="btn btn-outline"
          :aria-pressed="activePage === item.id" @click="openPage(item.id)">{{ item.label }}</button>
      </nav>
      <nav v-if="activePage === 'dictionaries'" class="paper-subnav dictionary-subnav" aria-label="Содержание словаря">
        <button type="button" class="btn btn-outline" :aria-pressed="dictionaryView === 'words'"
          @click="dictionaryView = 'words'">Слова</button>
        <button type="button" class="btn btn-outline" :aria-pressed="dictionaryView === 'personal'"
          @click="dictionaryView = 'personal'">Мои словари</button>
        <button type="button" class="btn btn-outline" :aria-pressed="dictionaryView === 'progress'"
          @click="dictionaryView = 'progress'">Прогресс по словам</button>
      </nav>
      <div v-if="activePage === 'profile' || viewingFriend" class="profile-page">
        <button v-if="viewingFriend" type="button" class="btn-outline friend-profile-back" @click="openPage(friendProfileOrigin)">
          {{ friendProfileOrigin === 'ranking' ? '← К рейтингу' : '← К друзьям' }}
        </button>
        <section class="profile-hero" :data-background="viewingFriend ? friendProfile.background : profileBackground" aria-label="Профиль">
          <div class="profile-avatar"><BearFace still :skin="viewingFriend ? friendProfile.skin : undefined" /></div>
          <div class="profile-identity">
            <h2>{{ viewingFriend ? '@' + friendProfile.nickname : social?.nickname ? '@' + social.nickname : 'Мой профиль' }}</h2>
            <p v-if="!viewingFriend" class="profile-diamonds"><DiamondIcon /> {{ standings.self?.diamonds ?? 0 }}</p>
            <button v-if="!viewingFriend" type="button" class="btn-accent" @click="openPage('wardrobe')">Гардероб →</button>
          </div>
          <div v-if="displayedRankProgress" class="profile-rank-progress">
            <div class="profile-rank-heading">
              <strong>{{ displayedRankProgress.points }} <span>баллов всего</span></strong>
              <span class="header-rank">{{ rank(displayedRankProgress.points) }}</span>
            </div>
            <progress :max="pointsPerRankStep" :value="displayedRankProgress.filled" aria-label="Прогресс до следующего ранга"></progress>
            <p v-if="displayedRankProgress.nextRank">До ранга «{{ displayedRankProgress.nextRank }}» осталось <strong>{{ displayedRankProgress.remaining }}</strong></p>
            <p v-else>Достигнут максимальный ранг</p>
          </div>
        </section>

        <section aria-labelledby="profile-achievements-title" class="profile-achievements">
          <h3 id="profile-achievements-title">{{ viewingFriend ? 'Достижения' : 'Мои достижения' }}</h3>
          <ul v-if="displayedAwards.length" class="profile-awards">
            <li v-for="award in displayedAwards" :key="award.id">
              <span class="profile-award-icon" :data-kind="award.kind">
                <img :src="award.image" alt="" loading="lazy" @error.once="useFallbackAwardIcon" />
              </span>
              <span class="profile-award-label">{{ award.name }}</span>
            </li>
          </ul>
          <div v-else class="profile-empty">
            <div class="profile-shelf" aria-hidden="true"></div>
            <p>Достижений пока нет</p>
          </div>
        </section>

        <section id="profile-progress" aria-label="Прогресс">
          <MainMenuPage :key="viewingFriend ? friendProfile.id : 'self'" :profile-user-id="viewingFriend ? friendProfile.id : undefined" />
        </section>
      </div>
      <p v-if="socialNotice?.page === activePage && activePage !== 'friends'" role="status">{{ socialNotice.text }}</p>
      <template v-if="activePage === 'settings'">
        <PersonalCabinetPage :section="settingsTab">
          <template #nickname>
          <form v-if="social" class="social-row" @submit.prevent="updateNickname">
            <label>Ник <input v-model.trim="nickname" minlength="3" maxlength="24" required /></label>
            <button type="submit" class="btn-save" :disabled="socialBusy">Сохранить</button>
          </form>
          </template>
        </PersonalCabinetPage>
      </template>
      <section v-if="activePage === 'wardrobe'" class="mock-page">
        <h2 class="mock-heading">Гардероб</h2>
        <div v-if="social" class="mock-grid wardrobe-layout">
          <aside class="mock-panel wardrobe-preview" aria-label="Предпросмотр">
            <div class="wardrobe-portrait" :data-background="previewBackground"><span class="mock-chip"><DiamondIcon /> {{ standings.self?.diamonds ?? 0 }}</span><BearFace still :skin="previewSkin ?? social.skin" /></div>
            <button v-if="previewSkin !== null || previewBackgroundId !== null" type="button" class="btn-outline" @click="clearWardrobePreview">Сбросить примерку</button>
            <button v-else-if="social.skin" type="button" class="btn-outline" :disabled="socialBusy" @click="equipSkin(0)">Снять аксессуар</button>
          </aside>
          <div class="mock-stack">
            <div class="rating-switch" aria-label="Категории гардероба">
              <button type="button" :aria-pressed="wardrobeTab === 'skin'" @click="wardrobeTab = 'skin'">Аксессуары</button>
              <button type="button" :aria-pressed="wardrobeTab === 'background'" @click="wardrobeTab = 'background'">Фоны</button>
            </div>
            <div class="wardrobe-scroll" tabindex="0" role="region" aria-label="Список товаров">
            <section v-for="group in wardrobeGroups" :key="group.title" class="mock-panel">
              <h3>{{ group.title }}</h3>
              <p v-if="!group.items.length">{{ group.empty }}</p>
              <div v-for="[skin, item] in group.items" :key="skin" class="mock-item" :class="{ equipped: equippedItem === Number(skin) }">
                <BearFace v-if="wardrobeTab === 'skin'" still accessory-only :skin="Number(skin)" />
                <span v-else class="background-swatch" :data-color="item.color" aria-hidden="true"></span>
                <strong>{{ item.name }}</strong>
                <div class="wardrobe-action">
                  <strong v-if="!group.owned"><DiamondIcon /> {{ item.price }}</strong>
                  <button type="button" class="btn-outline" :aria-pressed="previewItem === Number(skin)"
                    @click="previewWardrobeItem(Number(skin))">Примерить</button>
                  <button type="button" :class="group.owned ? 'btn-outline' : 'btn-accent wardrobe-buy'"
                    :disabled="socialBusy || equippedItem === Number(skin)" @click="equipWardrobeItem(Number(skin))">
                    {{ group.owned ? (equippedItem === Number(skin) ? 'Выбрано' : 'Выбрать') : 'Купить' }}
                  </button>
                </div>
              </div>
            </section>
            </div>
          </div>
        </div>
      </section>
      <section v-if="activePage === 'friends'" class="mock-page">
        <h2 class="mock-heading">Друзья</h2>
        <div v-if="social" class="mock-grid friends-layout">
          <section class="mock-panel">
              <h3>Мои друзья</h3>
              <p v-if="!social.friends.some(friend => friend.accepted)">Друзей пока нет.</p>
              <div v-for="friend in social.friends.filter(friend => friend.accepted)" :key="friend.id" class="mock-item friend-row">
                <BearFace still :skin="friend.skin" />
                <strong>@{{ friend.nickname }}</strong>
                <button type="button" class="mock-link" @click="viewFriend(friend.id)">Открыть профиль →</button>
              </div>
          </section>
          <div class="mock-stack">
            <section class="mock-panel">
              <h3>Добавить друга</h3>
              <form class="mock-form" @submit.prevent="addFriend(friendNickname)">
                <label>Ник<input v-model.trim="friendNickname" placeholder="@nickname" autocomplete="off" maxlength="25" required /></label>
                <ul v-if="friendMatches.length" class="friend-matches" aria-label="Совпадения по нику">
                  <li v-for="match in friendMatches" :key="match.nickname">
                    <button type="button" class="btn-outline" @click="selectFriendMatch(match.nickname)">
                      <BearFace still :skin="match.skin" />
                      <span>@<mark>{{ match.nickname.slice(0, searchPrefix.length) }}</mark>{{ match.nickname.slice(searchPrefix.length) }}</span>
                    </button>
                  </li>
                </ul>
                <p v-else-if="friendSearchEmpty" role="status">Совпадений нет.</p>
                <button type="submit" class="btn-accent" :disabled="socialBusy">Отправить заявку</button>
              </form>
              <p v-if="socialNotice?.page === 'friends'" class="friend-notice" role="status">{{ socialNotice.text }}</p>
            </section>
            <section class="mock-panel">
              <h3>Входящие заявки</h3>
              <p v-if="!social.friends.some(friend => !friend.accepted && friend.incoming)">Входящих заявок нет.</p>
              <div v-for="friend in social.friends.filter(friend => !friend.accepted && friend.incoming)" :key="friend.id" class="mock-item">
                <BearFace still :skin="friend.skin" />
                <strong>@{{ friend.nickname }}</strong>
                <button v-if="friend.incoming" type="button" class="btn-accent" :disabled="socialBusy" @click="addFriend(friend.nickname, true)">Принять</button>
                
              </div>
            </section>
            <section class="mock-panel">
              <h3>Отправленные заявки</h3>
              <p v-if="!outgoingFriends.length">Отправленных заявок нет.</p>
              <div v-for="friend in outgoingFriends" :key="friend.id" class="mock-item">
                <BearFace still :skin="friend.skin" />
                <strong>@{{ friend.nickname }}</strong>
                <span class="friend-request-state">Заявка отправлена</span>
                <button type="button" class="kit-icon-cross" :disabled="socialBusy" :aria-label="`Отменить заявку для @${friend.nickname}`"
                  @click="cancelFriendRequest(friend.id)">×</button>
              </div>
            </section>
          </div>
        </div>
      </section>
      <section v-if="activePage === 'ranking'" class="mock-page mock-grid rating-layout">
        <div class="mock-stack">
          <h2 class="mock-heading">Рейтинг</h2>
          <div class="rating-switch">
            <button type="button" :aria-pressed="!friendsOnly" @click="friendsOnly = false">Топ‑25</button>
            <button type="button" :aria-pressed="friendsOnly" @click="friendsOnly = true">Друзья</button>
          </div>
          <section v-if="standings.self" class="mock-panel">
            <h3>Твоё место</h3>
            <div class="friend-preview"><BearFace still /><div>
              <strong class="rating-place">{{ standings.self.position }} место</strong>
              <p>{{ standings.self.name }}</p>
              <span class="mock-chip">{{ rank(standings.self.points) }}</span>
            </div></div>
          </section>
          <p v-if="rankingError" role="status">{{ rankingError }}</p>
        </div>
        <div class="mock-panel ranking-table-panel">
          <table class="study-ranking"><thead><tr><th>Место</th><th>Ученик</th><th>Ранг</th></tr></thead>
            <tbody><tr v-for="row in rankingRows" :key="row.id" :class="{ 'ranking-top': row.position <= 3, 'ranking-self': row.id === standings.self?.id }">
              <td>{{ row.position }}</td><td><div class="ranking-user">
                <BearFace still :skin="row.skin ?? 0" />
                <button v-if="row.demo || social?.friends.some(friend => friend.accepted && friend.id === row.id)" type="button" class="mock-link" @click="viewFriend(row.id)">{{ row.name }}</button>
                <span v-else>{{ row.name }}</span>
              </div></td><td>{{ rank(row.points) }}</td>
            </tr></tbody>
          </table>
        </div>
      </section>
      <TodayPage v-if="activePage === 'today'" :recent="recent" @open="openPage" />
      <ConversationPage v-else-if="activePage === 'conversation'" v-model:turns="conversationTurns" />
      <component v-else-if="currentPage" :is="currentPage" :key="activePage + (activePage === 'dictionaries' ? dictionaryView : '')"
        v-bind="activityProps" @practice-opened="rememberPractice" @open-cards="openCards" @rewards-updated="refreshRewards" />
    </main>
    <ManualWindow ref="manualWindowRef" />
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import BearFace from '../BearFace.vue'
import DiamondIcon from '../DiamondIcon.vue'
import { normalizeClientAchievementImageUrl } from '../../utils/achievementNotify.js'
import TodayPage from './TodayPage.vue'
import MainMenuPage from './MainMenuPage.vue'
import PersonalCabinetPage from './PersonalCabinetPage.vue'
import LexiconPage from './LexiconPage.vue'
import LexiconLookupPage from './LexiconLookupPage.vue'
import GrammarPage from './GrammarPage.vue'
import DictionariesPage from './DictionariesPage.vue'
import ConversationPage from './ConversationPage.vue'
import StudyNotifications from '../StudyNotifications.vue'
import ManualWindow from '../windows/ManualWindow.vue'
import '../../styles/student.css'
import '../../styles/paper-layout.css'

const sections = [
  { id: 'today', label: 'Главная' },
  { id: 'study', label: 'Учиться', target: 'lexicon' },
  { id: 'conversation', label: 'Общение' },
  { id: 'ranking', label: 'Рейтинг' },
]
const profileTabs = [
  { id: 'profile', label: 'Профиль' },
  { id: 'friends', label: 'Друзья' },
  { id: 'wardrobe', label: 'Гардероб' },
  { id: 'settings', label: 'Настройки' },
]
const studySections = [
  { id: 'lexicon', label: 'Лексика' },
  { id: 'grammar', label: 'Грамматика' },
  { id: 'dictionaries', label: 'Словари' },
]
const studyIds = new Set(['lexicon', 'grammar'])
const router = useRouter()
const content = ref(null)
const manualWindowRef = ref(null)
const activePage = ref('today')
const isProfilePage = computed(() => profileTabs.some(tab => tab.id === activePage.value))
const dictionaryView = ref('words')
const settingsTab = ref('learning')
const settingsTabs = [
  { id: 'learning', label: 'Настройки обучения' },
  { id: 'account', label: 'Личный кабинет' },
]
const resumeId = ref(null)
const initialLexiconMode = ref(null)
const selectedDictionaryId = ref(null)
const conversationTurns = ref([])
const userId = localStorage.getItem('currentUserId')
const standings = ref({ self: null, modules: [], wordAwards: [], top: [], friendRanking: [] })
const rankingError = ref('')
const friendsOnly = ref(false)
const rankingRows = computed(() => friendsOnly.value ? standings.value.friendRanking : standings.value.top)
const ranks = ['Новичок', 'Любитель', 'Знаток', 'Мастер', 'Эксперт', 'Наставник', 'Эрудит', 'Виртуоз', 'Чемпион', 'Легенда']
const pointsPerRankStep = 150
const rankStep = points => Math.min(49, Math.floor(points / pointsPerRankStep))
function rank(points = 0) {
  const step = rankStep(points)
  return ranks[Math.floor(step / 5)] + ' ' + ['I', 'II', 'III', 'IV', 'V'][step % 5]
}

function getRankProgress(profile) {
  if (!profile) return null
  const points = Number(profile.points) || 0
  const step = rankStep(points)
  const nextThreshold = (step + 1) * pointsPerRankStep
  const maxed = step === ranks.length * 5 - 1
  return {
    points,
    filled: maxed ? pointsPerRankStep : points - step * pointsPerRankStep,
    nextRank: maxed ? null : rank(nextThreshold),
    remaining: maxed ? 0 : nextThreshold - points,
  }
}

let standingsRequest = 0
let rewardTimer
const notificationSnapshot = ref(null)

function refreshRewards() {
  clearTimeout(rewardTimer)
  rewardTimer = setTimeout(loadStandings, 250)
}
onBeforeUnmount(() => {
  clearTimeout(rewardTimer)
  standingsRequest++
})

async function loadStandings() {
  const request = ++standingsRequest
  try {
    const [response, legacy] = await Promise.all([
      fetch('/api/study/standings'),
      fetch('/api/achievements/user/' + encodeURIComponent(userId))
        .then(result => result.ok ? result.json() : null)
        .catch(() => null),
    ])
    if (!response.ok) throw new Error('Ranking unavailable')
    const result = await response.json()
    if (request !== standingsRequest) return
    standings.value = result
    if (Array.isArray(legacy)) unlockedAchievements.value = legacy.filter(item => item.unlocked)
    if (Array.isArray(legacy) || notificationSnapshot.value) {
      const points = Number(result.self?.points) || 0
      notificationSnapshot.value = { points, step: rankStep(points), rank: rank(points), awards: profileAwards.value }
    }
    rankingError.value = ''
  } catch {
    if (request === standingsRequest) rankingError.value = 'Не удалось загрузить рейтинг.'
  }
}

const social = ref(null)
const unlockedAchievements = ref([])
const awardIcons = {
  tasks: '/resources/awards/kniga.png',
  voice: '/resources/today/voice.png',
  days: '/resources/clock.png',
  perfect: '/resources/medal.png',
  modules: '/resources/kubok.png',
  words: '/resources/today/lexicon.png',
}
const locationAwardIcons = {
  'Лес': '/resources/awards/lesIcon.png',
  'Болото': '/resources/awards/bolotoIcon.png',
  'Поляна': '/resources/awards/polyanaIcon.png',
  'Берег реки': '/resources/awards/rekaIcon.png',
  'Холмы': '/resources/awards/holmIcon.png',
  'Горы': '/resources/awards/GoryIclon.png',
  'Озеро': '/resources/awards/ozeroIcon.png',
  'Пустыня': '/resources/awards/pustynyaIcon.png',
  'Саванна': '/resources/awards/savannaIcon.png',
  'Вишнёвый лес': '/resources/awards/vishnyaIcon.png',
  'Остров': '/resources/awards/ostrovIcon.png',
  'Арктика': '/resources/awards/LedIcon.png',
  'Ледяная пещера': '/resources/landscapes/ledyanaya_peshera.avif',
  'Джунгли': '/resources/awards/JungleICon.png',
}
const profileAwards = computed(() => formatProfileAwards(unlockedAchievements.value, standings.value))
function formatProfileAwards(unlocked, { practiceAwards = [], modules = [], wordAwards = [] }) {
  return [
  ...unlocked.map(item => ({
    id: 'legacy:' + item.id,
    name: item.name,
    kind: 'legacy',
    image: normalizeClientAchievementImageUrl(item.photoPath) || awardIcons.perfect,
  })),
  ...practiceAwards.map(item => {
    const kind = item.id.split(':')[0]
    if (item.id === 'modules:5') {
      return { ...item, kind, name: 'Кубок путешественника · 5 локаций', image: '/resources/awards/kubok.jpeg' }
    }
    return { ...item, kind, image: awardIcons[kind] || awardIcons.perfect }
  }),
  ...modules.map(name => ({
    id: 'location:' + name, name: 'Покоритель локации «' + name + '»', kind: 'modules', image: locationAwardIcons[name] || awardIcons.modules,
  })),
  ...wordAwards.map(goal => ({
    id: 'words:' + goal, name: 'Выучено ' + goal + ' слов', kind: 'words', image: awardIcons.words,
  })),
  ]
}

function useFallbackAwardIcon(event) {
  event.currentTarget.src = awardIcons.perfect
}

const wardrobeTab = ref('skin')
const defaultBackground = { name: 'Лаймовый лист', color: 'lime' }
const selectedBackground = computed(() => social.value?.backgrounds?.[social.value.background] || defaultBackground)
const profileBackground = computed(() => selectedBackground.value.color)
const previewSkin = ref(null)
const previewBackgroundId = ref(null)
const previewItem = computed(() => wardrobeTab.value === 'skin' ? previewSkin.value : previewBackgroundId.value)
const previewBackground = computed(() => {
  if (previewBackgroundId.value === 0) return defaultBackground.color
  return social.value?.backgrounds?.[previewBackgroundId.value]?.color ?? profileBackground.value
})

function previewWardrobeItem(id) {
  const preview = wardrobeTab.value === 'skin' ? previewSkin : previewBackgroundId
  preview.value = preview.value === id ? null : id
}

function clearWardrobePreview() {
  previewSkin.value = null
  previewBackgroundId.value = null
}

const equippedItem = computed(() => wardrobeTab.value === 'skin' ? social.value?.skin : social.value?.background || 0)
const wardrobeGroups = computed(() => {
  const isSkin = wardrobeTab.value === 'skin'
  const items = Object.entries(isSkin ? social.value?.skins || {} : { 0: defaultBackground, ...social.value?.backgrounds })
  const owned = isSkin ? social.value?.owned || [] : [0, ...(social.value?.ownedBackgrounds || [])]
  const isOwned = ([id]) => owned.includes(Number(id))
  return [
    { title: 'Есть у тебя', owned: true, items: items.filter(isOwned), empty: 'Пока ничего нет.' },
    { title: 'Можно купить', owned: false, items: items.filter(item => !isOwned(item)), empty: 'Всё куплено.' },
  ]
})
const nickname = ref('')
const socialNotice = ref(null)
const friendNickname = ref('')
const friendMatches = ref([])
const friendSearchEmpty = ref(false)
const selectedFriendNickname = ref('')
const searchPrefix = computed(() => friendNickname.value.replace(/^@/, '').toLowerCase())
const outgoingFriends = computed(() => social.value?.friends.filter(friend => !friend.accepted && !friend.incoming) || [])

function selectFriendMatch(name) {
  selectedFriendNickname.value = name
  friendNickname.value = '@' + name
  friendMatches.value = []
  friendSearchEmpty.value = false
}

watch([searchPrefix, activePage], ([prefix, page], [previousPrefix], onCleanup) => {
  friendMatches.value = []
  friendSearchEmpty.value = false
  if (prefix !== previousPrefix && socialNotice.value?.page === 'friends') socialNotice.value = null
  if (page !== 'friends' || prefix === selectedFriendNickname.value || !/^[\p{L}\p{N}_]{2,24}$/u.test(prefix)) return
  selectedFriendNickname.value = ''
  const request = new AbortController()
  const timer = setTimeout(async () => {
    try {
      const response = await fetch('/api/study/friends/search?q=' + encodeURIComponent(prefix), { signal: request.signal })
      if (!response.ok) return
      const matches = await response.json()
      if (request.signal.aborted) return
      friendMatches.value = matches
      friendSearchEmpty.value = matches.length === 0
    } catch (error) {
      if (!request.signal.aborted) console.error('Ошибка поиска по нику:', error)
    }
  }, 160)
  onCleanup(() => {
    clearTimeout(timer)
    request.abort()
  })
})
const friendProfile = ref(null)
const friendProfileOrigin = ref('friends')
const viewingFriend = computed(() => activePage.value === 'friend-profile' && Boolean(friendProfile.value))
const displayedRankProgress = computed(() => getRankProgress(viewingFriend.value ? friendProfile.value : standings.value.self))
const displayedAwards = computed(() => {
  if (!viewingFriend.value) return profileAwards.value
  const { unlocked = [], practiceAwards, locations: modules, wordAwards } = friendProfile.value
  return formatProfileAwards(unlocked, { practiceAwards, modules, wordAwards })
})
let friendProfileRequest = 0
const socialBusy = ref(false)
provide('bearSkin', computed(() => social.value?.skin || 0))

async function loadSocial() {
  const response = await fetch('/api/study/profile')
  if (!response.ok) return
  social.value = await response.json()
  nickname.value = social.value.nickname
}

async function changeSocial(path, method, data) {
  if (socialBusy.value) return
  socialBusy.value = true
  const page = activePage.value
  socialNotice.value = null
  try {
    const response = await fetch('/api/study/' + path, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error)
    await Promise.all([loadSocial(), loadStandings()])
    return result
  } catch (error) {
    if (activePage.value === page) socialNotice.value = { page, text: error.message || 'Не удалось сохранить изменение.' }
    return null
  } finally {
    socialBusy.value = false
  }
}

const updateNickname = () => changeSocial('nickname', 'PUT', { nickname: nickname.value })
const equipSkin = skin => changeSocial('skin', 'PUT', { skin })
const cancelFriendRequest = id => changeSocial('friends/' + id, 'DELETE')
const equipWardrobeItem = id => changeSocial(wardrobeTab.value, 'PUT', { [wardrobeTab.value]: id })
async function addFriend(name, accept = false) {
  const submittedName = name.replace(/^@/, '')
  if (!submittedName) return
  const result = await changeSocial('friends', 'POST', { nickname: submittedName, accept })
  if (!result || activePage.value !== 'friends') return
  friendNickname.value = ''
  selectedFriendNickname.value = ''
  await nextTick()
  if (result.accepted && activePage.value === 'friends') {
    socialNotice.value = { page: 'friends', text: `@${result.nickname} теперь в списке друзей.` }
  }
}

async function viewFriend(id) {
  const request = ++friendProfileRequest
  const origin = activePage.value
  try {
    const response = await fetch('/api/study/friends/' + id)
    if (!response.ok) throw new Error('Профиль недоступен.')
    const profile = await response.json()
    if (request !== friendProfileRequest || activePage.value !== origin) return
    friendProfileOrigin.value = origin
    friendProfile.value = { ...profile, id }
    openPage('friend-profile')
  } catch {
    if (request === friendProfileRequest && activePage.value === origin) {
      socialNotice.value = { page: origin, text: 'Не удалось открыть профиль друга.' }
    }
  }
}

function refreshSocial() {
  const page = activePage.value
  void loadSocial().catch(() => {
    if (activePage.value === page) socialNotice.value = { page, text: 'Не удалось загрузить профиль.' }
  })
}

onMounted(() => {
  void loadStandings()
  refreshSocial()
})
watch(activePage, (page, previousPage, onCleanup) => {
  socialNotice.value = null
  friendProfileRequest++
  if (page !== 'friend-profile') friendProfile.value = null
  if (page === 'friends') {
    const timer = setInterval(refreshSocial, 10000)
    onCleanup(() => clearInterval(timer))
  }
  if (page !== 'wardrobe') clearWardrobePreview()
  if (page === 'ranking' || page === 'profile') void loadStandings()
  if (['profile', 'friends', 'wardrobe', 'settings'].includes(page)) refreshSocial()

})
const recentKey = userId ? `vavenglish.recentPractice.${userId}` : null
let saved = null
try { if (recentKey) saved = JSON.parse(localStorage.getItem(recentKey)) } catch {}
const recent = ref(studyIds.has(saved?.section) ? saved : null)
const activeGroup = computed(() => studySections.some(item => item.id === activePage.value) ? 'study' : activePage.value)
const currentPage = computed(() => ({
  lexicon: LexiconPage,
  grammar: GrammarPage,
  dictionaries: dictionaryView.value === 'progress' ? LexiconLookupPage : DictionariesPage,
})[activePage.value])
const activityProps = computed(() => activePage.value === 'dictionaries' ? {
  personal: dictionaryView.value === 'personal',
  selectedId: selectedDictionaryId.value,
  'onUpdate:selectedId': id => { selectedDictionaryId.value = id },
} : studyIds.has(activePage.value) ? { resumeId: resumeId.value, ...(activePage.value === 'lexicon' && { initialMode: initialLexiconMode.value }) } : {})
watch([activePage, dictionaryView], () => { if (content.value) content.value.scrollTop = 0 })

function openPage(section, resume = false, activityId = null) {
  if (section === 'progress') {
    activePage.value = 'profile'
    nextTick(() => document.getElementById('profile-progress')?.scrollIntoView({ block: 'start' }))
    return
  }
  if (section === activePage.value) return
  initialLexiconMode.value = null
  resumeId.value = activityId || (resume && recent.value?.section === section ? recent.value.id : null)
  activePage.value = section
}

function openCards(id) {
  openPage('lexicon', false, id)
  initialLexiconMode.value = 'cards'
}

function rememberPractice({ id, title }) {
  if (!studyIds.has(activePage.value) || !id || !title) return
  recent.value = { section: activePage.value, id, title }
  if (recentKey) {
    try { localStorage.setItem(recentKey, JSON.stringify(recent.value)) } catch {}
  }
}

const signingOut = ref(false)
const signOutError = ref('')
async function signOut() {
  if (signingOut.value) return
  signingOut.value = true
  signOutError.value = ''
  try {
    const response = await fetch('/api/auth/logout', { method: 'POST' })
    if (!response.ok) throw new Error('Logout failed')
    localStorage.removeItem('rememberUser')
    localStorage.removeItem('currentUserId')
    localStorage.removeItem('user')
    await router.replace('/auth')
  } catch {
    signOutError.value = 'Не удалось выйти из аккаунта. Попробуйте ещё раз.'
  } finally {
    signingOut.value = false
  }
}
</script>

<style scoped>
.study-rewards { margin-block: 16px; padding: 18px; overflow-x: auto; }
.study-ranking { border-collapse: collapse; width: 100%; }
.study-ranking th, .study-ranking td { text-align: left; padding: 10px; border-bottom: 1px solid #e8dfd1; }

.social-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-block: 10px; }
.social-row input { max-width: 100%; }
.social-block { margin-block: 14px; }
.social-block summary { cursor: pointer; font-weight: 700; }
.wardrobe { display: flex; flex-wrap: wrap; gap: 16px; padding: 18px 0; }
.wardrobe-item { display: grid; justify-items: center; gap: 10px; padding: 12px; }
.friend-preview { display: flex; align-items: center; gap: 12px; }

.friend-profile-back { justify-self: start; }
.profile-subnav { margin-bottom: clamp(16px, 2vw, 28px); }
.profile-page { width: min(100%, 1260px); margin: 0 auto; display: grid; gap: clamp(24px, 4vw, 52px); }
.profile-hero {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: clamp(22px, 5vw, 68px);
  padding: clamp(24px, 4.5vw, 64px);
  border-radius: 30px;
  background: #f5edde;
}
.profile-avatar {
  display: grid;
  place-items: center;
  width: clamp(150px, 21vw, 285px);
  aspect-ratio: 1;
  background: radial-gradient(circle at 45% 45%, #e2fb9e 12%, #c8f36d 68%, #cee989 70%);
  border: 4px dashed #e6f4bd;
  border-radius: 47% 54% 46% 52%;
  rotate: -4deg;
}
.profile-avatar :deep(.bear-face) { transform: scale(1.35) rotate(4deg); }
.profile-identity { z-index: 1; min-width: 0; }
.profile-identity h2 { margin: 0; font-size: clamp(30px, 5vw, 68px); font-family: var(--kit-display); overflow-wrap: anywhere; }
.profile-diamonds { display: flex; align-items: center; gap: 8px; font-size: clamp(22px, 3vw, 39px); font-weight: 750; margin: 12px 0 16px; }
.profile-rank-progress {
  flex: 1 1 225px;
  min-width: 0;
  padding: clamp(14px, 2vw, 23px);
  border: 1px solid #e8d6bf;
  border-radius: 20px;
  background: #fffaf1;
}
.profile-rank-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.profile-rank-heading strong { font-size: 24px; }
.profile-rank-heading strong span { font-size: 14px; }
.profile-rank-progress p { margin: 8px 0 0; font-size: 14px; }
.profile-rank-progress progress { margin-top: 12px; }
@media (min-width: 900px) {
  .profile-page > .profile-hero { display: grid; grid-template-columns: auto minmax(0, 1fr) minmax(225px, .75fr); gap: clamp(22px, 3vw, 48px); }
  .profile-page .profile-identity h2 { font-size: clamp(30px, 4vw, 68px); }
}
.profile-achievements h3 { margin: 0; font-family: var(--kit-display); font-size: clamp(24px, 4vw, 42px); }
.profile-empty { display: grid; justify-items: center; gap: 18px; padding: 38px 12px 12px; }
.profile-empty p { font-size: clamp(19px, 2.7vw, 31px); font-weight: 750; margin: 0; }
.profile-shelf { position: relative; width: min(65%, 385px); height: 22px; background: linear-gradient(#eaa764, #bc783b); border-radius: 50px; margin-bottom: 24px; box-shadow: 0 3px #a36634; }
.profile-shelf::before, .profile-shelf::after { content: ''; position: absolute; top: 100%; width: 24px; height: 22px; background: #ad6d36; border-radius: 0 0 12px 12px; }
.profile-shelf::before { left: 13%; }
.profile-shelf::after { right: 13%; }
.profile-awards {
  list-style: none;
  padding: 0;
  margin: 24px 0 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(126px, 100%), 1fr));
  gap: 25px 16px;
}
.profile-awards li { display: grid; justify-items: center; align-content: start; gap: 10px; text-align: center; }
.profile-award-icon {
  display: grid;
  place-items: center;
  width: 82px;
  aspect-ratio: 1;
  border-radius: 50%;
  border: 1px solid #e8d6bf;
  background: #faeddb;
}
.profile-award-icon[data-kind="words"], .profile-award-icon[data-kind="tasks"] { background: #eef6cf; border-color: #dfebad; }
.profile-award-icon[data-kind="voice"], .profile-award-icon[data-kind="perfect"] { background: #fce4ee; border-color: var(--field-border); }
.profile-award-icon[data-kind="days"] { background: #e9f2f6; border-color: #d3e4eb; }
.profile-award-icon img { width: 52%; height: 52%; object-fit: contain; }
.profile-award-label { font-weight: 650; line-height: 1.3; overflow-wrap: anywhere; }
#profile-progress { min-width: 0; scroll-margin-top: 12px; }
@media (min-width: 760px) { .profile-avatar :deep(.bear-face) { transform: scale(2.05) rotate(4deg); } }

.study-profile-tools { display: flex; align-items: center; gap: clamp(4px, 1vw, 12px); }
.header-rank { padding: 7px 12px; border-radius: 999px; background: #efe3d1; font-size: .8em; }
.mock-page { width: min(100%, 1400px); margin: 0 auto; color: #382219; }
.mock-heading { font-family: var(--kit-display); font-size: clamp(36px, 5vw, 72px); margin: 16px 0 34px; width: fit-content; position: relative; }
.mock-heading::after { content: ''; position: absolute; width: 86%; height: 10px; left: 5%; bottom: -9px; background: var(--active); mask: var(--kit-pink-brush) center / 100% 100% no-repeat; }
.mock-grid { display: grid; align-items: start; gap: 18px; grid-template-columns: minmax(0, 1fr) minmax(0, 1.65fr); }
.friends-layout { grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr); }
.rating-layout { grid-template-columns: minmax(230px, .7fr) minmax(0, 1.8fr); }
.mock-stack { display: grid; gap: 16px; }
.mock-panel { padding: clamp(14px, 2vw, 26px); border: 1px solid #d8c3ab; border-radius: 22px; background: #fbf3e7; min-width: 0; }
.mock-panel h3 { margin: 0 0 16px; font-family: var(--kit-display); font-size: clamp(22px, 2.5vw, 34px); }
.mock-item { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 12px; margin-block: 10px; border-radius: 15px; border: 1px solid #e4d3bf; }
.mock-item.equipped { border: 2px solid #bce957; }
.mock-item strong { flex: 1; overflow-wrap: anywhere; }
.mock-item :deep(.bear-face) { zoom: .67; }
.wardrobe-portrait { position: relative; display: grid; place-items: center; min-height: clamp(240px, 28vw, 390px); border-radius: 16px; background: radial-gradient(ellipse at 42% 42%, #e8ffa7, #c9ef6a); }
.wardrobe-portrait :deep(.bear-face) { transform: scale(2.15); }
.mock-chip { display: inline-block; padding: 6px 12px; border-radius: 50px; background: #dcf599; font-weight: 750; }
.wardrobe-portrait .mock-chip { position: absolute; left: 12px; top: 12px; background: #fffaf0; z-index: 1; }
.mock-form { display: grid; gap: 12px; }
.mock-form label { display: grid; gap: 6px; }
.mock-form input { width: 100%; }
.mock-form > button { justify-self: start; }
.friend-matches { display: grid; gap: 5px; max-height: 235px; overflow: auto; margin: 0; padding: 3px; list-style: none; }
#app .friend-matches button { display: flex; align-items: center; gap: 10px; text-align: left; width: 100%; min-height: 46px; }
.friend-matches button :deep(.bear-face) { zoom: .35; flex: none; }
.friend-matches mark { color: inherit; background: #e6f4bc; border-radius: 4px; }
.friend-notice { margin-bottom: 0; }
.friend-request-state {
  display: inline-block;
  max-width: 100%;
  padding: 5px 10px;
  border-radius: 999px;
  background: #efe3d1;
  color: #5d5145;
  font: 600 .8rem/1.35 var(--kit-display);
  overflow-wrap: anywhere;
}
#app .wardrobe-action .wardrobe-buy { rotate: -3deg; }
.social-row > .btn-save { width: auto; }
.mock-link { border: 0; border-bottom: 3px solid #bfe854; background: transparent; color: inherit; font: inherit; font-weight: 750; cursor: pointer; }
.rating-switch { display: flex; gap: 8px; }
.rating-switch button { border: 0; border-radius: 50px; background: #f3e6d3; padding: 10px 15px; font: inherit; font-weight: 750; cursor: pointer; }
.rating-switch button[aria-pressed="true"] { background: #c8f36d; }
.rating-place { font-size: clamp(25px, 3.2vw, 43px); }
.ranking-table-panel { overflow-x: auto; padding: 0; }
.study-ranking th { background: #f5e8d5; }
.ranking-top { background: #f9dbe5; }
.ranking-self { background: #e1f6a4; }
@media (max-width: 820px) { .mock-grid { grid-template-columns: minmax(0, 1fr); } }

.wardrobe-action { display: grid; justify-items: center; gap: 7px; }
.wardrobe-portrait[data-background="rose"] { background: radial-gradient(ellipse at 42% 42%, #ffe9f3, #efa7c9); }
.wardrobe-portrait[data-background="sky"] { background: radial-gradient(ellipse at 42% 42%, #effaff, #9fd9f1); }
.profile-hero[data-background="rose"] { background: #faeaf2; }
.profile-hero[data-background="sky"] { background: #e7f2f7; }
.profile-hero[data-background="rose"] .profile-avatar { background: #f7bbd9; border-color: var(--field-border); }
.profile-hero[data-background="sky"] .profile-avatar { background: #abdff3; border-color: #e2f5fb; }
.study-ranking th, .study-ranking td { padding: clamp(12px, 1.9vw, 23px) clamp(14px, 2.5vw, 34px); }
.study-ranking th + th, .study-ranking td + td { border-left: 1px solid #bca38735; }

.rating-layout { padding-top: clamp(24px, 4vw, 48px); grid-template-columns: minmax(230px, 320px) minmax(0, 670px); justify-content: center; }
.study-ranking th, .study-ranking td { padding: 11px 20px; }
.study-ranking th:first-child { width: 18%; }
.study-ranking th:last-child { width: 29%; }
.background-swatch { display: inline-block; flex: none; width: 58px; height: 36px; border-radius: 9px; background: #d3f48a; }
.background-swatch[data-color="rose"] { background: #f3add1; }
.background-swatch[data-color="sky"] { background: #afdaf0; }
@media (max-width: 820px) { .rating-layout { grid-template-columns: minmax(0, 1fr); } }

:is(.wardrobe-portrait[data-background="lavender"], .background-swatch[data-color="lavender"], .profile-hero[data-background="lavender"]) { background: #e4d6f5; }
:is(.wardrobe-portrait[data-background="peach"], .background-swatch[data-color="peach"], .profile-hero[data-background="peach"]) { background: #f9d3b9; }
:is(.wardrobe-portrait[data-background="mint"], .background-swatch[data-color="mint"], .profile-hero[data-background="mint"]) { background: #c9eadc; }
:is(.wardrobe-portrait[data-background="forest"], .background-swatch[data-color="forest"], .profile-hero[data-background="forest"]) { --wardrobe-scene: url('/resources/landscapes/les.avif'); }
:is(.wardrobe-portrait[data-background="river"], .background-swatch[data-color="river"], .profile-hero[data-background="river"]) { --wardrobe-scene: url('/resources/landscapes/reka.jpeg'); }
:is(.wardrobe-portrait[data-background="cherry"], .background-swatch[data-color="cherry"], .profile-hero[data-background="cherry"]) { --wardrobe-scene: url('/resources/landscapes/cherrywood.avif'); }
.wardrobe-portrait:is([data-background="forest"], [data-background="river"], [data-background="cherry"]),
.background-swatch:is([data-color="forest"], [data-color="river"], [data-color="cherry"]) { background: var(--wardrobe-scene) center / cover; }
.profile-hero:is([data-background="forest"], [data-background="river"], [data-background="cherry"]) { background: linear-gradient(90deg, #fcf8edee, #fcf8edaa), var(--wardrobe-scene) center / cover; }
.wardrobe-layout .mock-item :deep(.accessoryOnly) { margin-block: -10px; }
.wardrobe-layout aside > button { margin-top: 12px; }

.wardrobe-scroll {
  display: grid;
  gap: 12px;
  max-height: clamp(260px, 58dvh, 570px);
  overflow-y: auto;
  overscroll-behavior-y: contain;
  scrollbar-gutter: stable;
  scrollbar-color: #b2a08c #f1e7d8;
  padding-right: 7px;
}
.wardrobe-action button[aria-pressed="true"] { border-color: var(--field-border); }

.ranking-user { display: flex; align-items: center; gap: 9px; }
.ranking-user :deep(.bear-face) { zoom: .35; }
.ranking-user .mock-link { border-bottom: 0; padding: 0; }
.ranking-user .mock-link:hover { color: #966045; }
</style>

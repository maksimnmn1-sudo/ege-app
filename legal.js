export const LEGAL_VERSION = '2026-12-18-draft-2';

const operator = 'Насенников Максим Николаевич, физическое лицо, применяющее специальный налоговый режим «Налог на профессиональный доход» (самозанятый). Электронная почта для обращений: egetinderofficial@gmail.com.';

export const LEGAL_DOCUMENTS = {
  offer: {
    title: 'Публичная оферта',
    sections: [
      ['Исполнитель и предмет договора', `${operator} Сервис предоставляет доступ к тренировочным заданиям ЕГЭ, объяснениям, статистике и функции безлимита. Сервис предназначен для самостоятельной подготовки и не гарантирует конкретный результат экзамена.`],
      ['Стоимость и срок', 'Безлимит стоит 185 Telegram Stars за каждые 30 дней. После успешной оплаты бот выдаёт уникальный код, привязанный к аккаунту покупателя. Код активируется в профиле один раз. Срок доступа составляет 30 суток с момента активации. Если безлимит уже действует, новый период добавляется к его окончанию.'],
      ['Принятие оферты и оплата', 'Перед выставлением счёта пользователь самостоятельно подтверждает согласие с условиями оферты и автоматическим продлением. Договор на платный доступ заключается при успешной оплате выставленного счёта. Оплата производится через Telegram Stars. При покупке несовершеннолетним следует учитывать его дееспособность и получить разрешение законного представителя, когда оно необходимо по закону.'],
      ['Автопродление и отмена', 'Списание 185 Stars повторяется каждые 30 дней с даты оформления подписки, независимо от даты активации предыдущего кода. При каждом успешном списании выдаётся новый код. Автопродление можно отключить в профиле. Это прекращает будущие списания, сохраняя ранее оплаченные коды и срок доступа.'],
      ['Отказ и возврат', 'Пользователь вправе обратиться за прекращением договора и возвратом в случаях и порядке, предусмотренных применимым законодательством. Для рассмотрения обращения укажите аккаунт Telegram и сведения об оплате. Возвраты производятся через доступные механизмы Telegram Stars. Возвращённый платёж аннулирует соответствующий код или приобретённый им период доступа.'],
      ['Поддержка и споры', 'По вопросам оплаты, кодов, отмены и возвратов обращайтесь к исполнителю по электронной почте egetinderofficial@gmail.com, через бота @ege_tinder_support_bot или команду /paysupport основного бота. Исполнитель рассматривает обращения и соблюдает предусмотренные законом права потребителей.'],
      ['Изменение условий', 'Новая редакция условий применяется к новым приобретениям после ознакомления пользователя. Уже согласованные обязательства исполняются на согласованных условиях с учётом обязательных требований закона.']
    ]
  },
  privacy: {
    title: 'Политика обработки персональных данных',
    sections: [
      ['Оператор и область действия', `${operator} Политика описывает обработку данных в Mini App ЕГЭ Тиндер, его основном боте и боте поддержки. По вопросам персональных данных обращайтесь по электронной почте egetinderofficial@gmail.com или через @ege_tinder_support_bot.`],
      ['Какие данные обрабатываются', 'Telegram может предоставлять идентификатор аккаунта, имя, имя пользователя и параметры запуска приложения. В приложении сохраняются ответы, ошибки, статистика, настройки, дата экзамена и достижения. При подключении платной подписки обрабатываются идентификаторы платежей, сумма в Stars, время оплаты, активационные коды, срок подписки и сведения о возврате. При обращении в поддержку обрабатываются сообщения и необходимые идентификаторы переписки.'],
      ['Для чего и на каком основании', 'Данные используются для работы тренажёра, восстановления прогресса, исполнения договора, предоставления платного доступа, защиты от повторного использования кодов, обработки обращений и выполнения требований законодательства. Обработка производится в пределах, необходимых для предоставления запрошенных функций и исполнения договора, либо на ином применимом законном основании. Если требуется согласие, оно запрашивается отдельно.'],
      ['Хранение и получатели', 'Прогресс и настройки сохраняются в памяти браузера (localStorage) и, при доступности, в Telegram CloudStorage. Планируемая платная версия использует серверное хранилище для счетов, кодов и платежей. Telegram участвует в авторизации, доставке сообщений и обработке Stars. Обращения получает администратор поддержки. Банковские реквизиты приложение не запрашивает. Конкретное место размещения серверных баз и условия передачи данных должны быть определены до запуска оплачиваемой версии.'],
      ['Сроки и безопасность', 'Данные хранятся столько, сколько необходимо для соответствующих целей и выполнения обязательных требований закона. По завершении цели данные удаляются или обезличиваются, если продолжение хранения не требуется по закону. Платёжные коды привязываются к покупателю; запросы к серверу проверяются на принадлежность аккаунту.'],
      ['Права пользователя', 'Можно запросить информацию об обработке, исправление, ограничение или прекращение обработки, удаление данных при наличии законных оснований, а также отозвать отдельное согласие. Направьте обращение по электронной почте egetinderofficial@gmail.com или через @ege_tinder_support_bot. В профиле доступен сброс учебного прогресса; для удаления серверных записей и переписки необходимо отдельное обращение.'],
      ['Сторонние сервисы', 'На работу Telegram распространяется его собственная политика конфиденциальности. Для отображения интерфейса браузер также может загружать шрифты Google Fonts. Сервис использует локальное хранилище и кеш приложения для сохранения настроек и офлайн-работы.']
    ]
  }
};

export function renderLegalDocument(container, kind) {
  const documentInfo = LEGAL_DOCUMENTS[kind];
  container.replaceChildren();
  const title = document.createElement('h2');
  title.textContent = documentInfo.title;
  const version = document.createElement('p');
  version.className = 'legal-note';
  version.textContent = 'Проект документа · редакция ' + LEGAL_VERSION;
  container.append(title, version);
  for (const [heading, text] of documentInfo.sections) {
    const h = document.createElement('h3');
    h.textContent = heading;
    const p = document.createElement('p');
    p.textContent = text;
    container.append(h, p);
  }
}

export function initLegalDialog() {
  const dialog = document.getElementById('legal-dialog');
  const content = document.getElementById('legal-dialog-content');
  const actions = document.getElementById('legal-dialog-actions');
  let mode = '';
  let finish;
  let accepted = false;

  function button(label, action, primary = false) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = primary ? 'btn-promo legal-primary' : 'btn-secondary';
    element.textContent = label;
    element.addEventListener('click', action);
    return element;
  }

  function close(result) {
    dialog.close();
    const resolve = finish;
    finish = null;
    resolve?.(result);
  }

  function showDocument(kind) {
    renderLegalDocument(content, kind);
    actions.replaceChildren(button(mode === 'document' ? 'Закрыть' : 'Назад', () => {
      if (mode === 'document') close(false);
      else showSummary();
    }));
    content.scrollTop = 0;
  }

  function showSummary() {
    content.replaceChildren();
    actions.replaceChildren();
    const title = document.createElement('h2');
    const description = document.createElement('p');
    title.textContent = mode === 'welcome' ? 'Добро пожаловать!' : 'Подписка на 30 дней';
    description.textContent = mode === 'welcome'
      ? 'Перед началом ознакомься с политикой обработки данных и условиями платного доступа. Документы всегда доступны в профиле.'
      : '185 ⭐ каждые 30 дней. После каждого списания ты получишь одноразовый код. Автопродление можно отключить в профиле.';
    content.append(title, description);
    content.append(button('Политика обработки данных', () => showDocument('privacy')),
      button('Публичная оферта', () => showDocument('offer')));
    if (mode === 'welcome') {
      actions.append(button('Ознакомился, продолжить', () => close(true), true));
    } else {
      const label = document.createElement('label');
      label.className = 'legal-check';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = accepted;
      label.append(checkbox, document.createTextNode('Принимаю оферту и соглашаюсь на автоматическое списание 185 Stars каждые 30 дней.'));
      const next = button('Перейти к оплате', () => close(true), true);
      next.disabled = !accepted;
      checkbox.addEventListener('change', () => { accepted = checkbox.checked; next.disabled = !accepted; });
      content.append(label);
      actions.append(next, button('Отмена', () => close(false)));
    }
    content.scrollTop = 0;
  }

  function open(nextMode, kind) {
    if (dialog.open) return Promise.resolve(false);
    mode = nextMode;
    accepted = false;
    if (kind) showDocument(kind);
    else showSummary();
    dialog.showModal();
    return new Promise(resolve => { finish = resolve; });
  }

  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (mode !== 'welcome') close(false);
  });
  document.querySelectorAll('[data-legal-document]').forEach(element => {
    element.addEventListener('click', () => open('document', element.dataset.legalDocument));
  });

  return {
    async welcome() {
      const user = window.Telegram?.WebApp?.initDataUnsafe?.user?.id ?? 'local';
      const key = 'ege_tinder_legal_notice_' + user;
      try { if (localStorage.getItem(key) === LEGAL_VERSION) return; } catch {}
      if (await open('welcome')) {
        try { localStorage.setItem(key, LEGAL_VERSION); } catch {}
      }
    },
    acceptOffer: () => open('purchase')
  };
}

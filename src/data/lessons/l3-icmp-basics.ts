import type { Lesson } from './types';

/** ICMPv4 is directly carried in IPv4; this lesson is reusable across OSI and TCP/IP questions. */
export const LESSON_L3_ICMP_BASICS: Lesson = {
  id: 'l3-icmp-basics',
  title: 'ICMP и ping: где живёт служебное сообщение',
  category: 'L3 · ICMP',
  osiLayers: ['L3'],
  difficulty: 'beginner',
  summary: 'Почему ping не использует TCP или UDP, что означает ICMP Type и как сообщение вложено в Ethernet и IP.',
  terms: ['ICMP', 'IPv4', 'ping', 'Echo Request', 'Echo Reply', 'TTL', 'TCP', 'UDP', 'Wireshark'],
  blocks: [
    { heading: 'Зачем IP нужны служебные сообщения',
      body: 'ICMP помогает IP сообщать о доставке и ошибках. Например, ping посылает запрос Echo Request.\n\nПредставь одну пробу IPv4. В захвате виден отправленный запрос. Что можно заключить в каждом случае?\n\n- **Пришёл ответ на наш запрос (Echo Reply).** Удалось получить ответ на эту пробу. Это не проверка сайта или другого сервиса.\n- **Пришла ошибка для нашей пробы (ICMP Time Exceeded, тип 11, код 0).** Маршрутизатор сообщил, что на нём исчерпан TTL пакета (запас переходов). Это не ответ адресата.\n- **До таймаута не видно ни ответа, ни ошибки для этой пробы.** Это не показывает, где и почему не появился ответ. Строка «таймаут» в ping не означает, что программа получила пакет.\n\nICMP переносится прямо в IP, без TCP и UDP.' },
    { heading: 'Три оболочки в одном захвате',
      body: 'В Wireshark можно увидеть один и тот же ping как Ethernet-кадр, внутри которого лежит IP-пакет, а внутри IP — ICMP-сообщение. Это вложенные объекты разных уровней.\n\nДля обычного ping по IPv4 цепочка такая: Ethernet → IPv4 → ICMP Echo Request. ICMP здесь вложен непосредственно в IPv4, без заголовков TCP и UDP.\n\nНа другом канальном участке внешняя оболочка может измениться, но принцип останется прежним: сообщение ICMP переносится IP-пакетом. Поэтому вопрос «куда непосредственно вложен ICMP» требует ответа «IP», а не «Ethernet».' },
    { heading: 'ICMP в OSI и TCP/IP',
      practiceLink: 'packet',
      body: 'Модель OSI подробно разделяет сетевые функции. Управление и диагностика IP обычно относятся к L3, поэтому ICMP в учебном соответствии ставят на сетевой уровень.\n\nВ модели TCP/IP ICMP связывают с Internet layer. IP-заголовок указывает тип вложенного протокола. У ICMP есть собственные типы сообщений, но нет обычных портов TCP/UDP.\n\nНапример, RST — флаг TCP, а Echo Request — сообщение ICMP: оба могут быть видны в одном анализаторе, но относятся к разным механизмам.' },
  ],
  professional: {
    summary: 'ICMPv4 Protocol=1, Type/Code и анализ вложения IPv4 и диагностики ping.',
    terms: ['ICMPv4', 'Protocol', 'Echo Request', 'Echo Reply', 'Time Exceeded', 'IPv4', 'Wireshark'],
    blocks: [
      { heading: 'Вложение и поля',
        practiceLink: 'packet',
        body: 'RFC 792 определяет ICMPv4, инкапсулируемый непосредственно в IPv4: значение поля IPv4 Protocol равно 1. ICMP Echo Request — Type 8/Code 0; Echo Reply — Type 0/Code 0. TCP и UDP между IPv4 и ICMP не присутствуют.\n\nICMP header содержит Type, Code, Checksum и поля, зависящие от типа. Identifier и Sequence Echo не являются TCP или UDP портами; фильтры по tcp.port не показывают такие сообщения.' },
      { heading: 'Как проверить захват',
        body: 'В Wireshark отфильтруй icmp и раскрой Ethernet II → IPv4 → ICMP. У внешнего IPv4 проверь Protocol = 1. Чтобы связать Echo Reply с запросом, сравни IP-адреса и поля Identifier и Sequence.\n\nВ ICMP-ошибке два разных IP-заголовка: внешний показывает, кто отправил ошибку; вложенный относится к исходной пробе. RFC 792 описывает вложенный исходный IP-заголовок и первые 8 байт данных исходного IP-пакета. Для Echo Request они содержат Identifier и Sequence. Сравни вложенные Src и Dst, Protocol = 1, тип 8 и код 0, Identifier и Sequence с отправленным запросом. Если нужных полей не видно или совпадений несколько, уверенно связать ошибку с этой пробой нельзя.\n\nЕсли ответ не приходит, проверь направление, промежуточные захваты, фильтрацию и TTL. По одному таймауту нельзя локализовать обрыв.' },
    ],
    sources: ['RFC 792 — Internet Control Message Protocol', 'RFC 791 — Internet Protocol', 'RFC 1812 — требования к IPv4-маршрутизаторам, §4.3.2.3–4 и §5.3.1'],
  },
  relatedQuestionIds: ['gen-osi-a-9', 'tcp-07'],
  sources: ['RFC 792 — Internet Control Message Protocol', 'RFC 791 — Internet Protocol'],
};

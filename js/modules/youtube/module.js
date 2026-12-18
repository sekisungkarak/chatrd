/* ------------------------ */
/* YOUTUBE MODULE VARIABLES */
/* ------------------------ */

const youtubeService                    = getURLParam("youtubeService", "geseki");
const showYoutube                       = getURLParam("showYoutube", false);
const showYouTubeMessages               = getURLParam("showYouTubeMessages", true);
const showYouTubeNewSubscriber          = getURLParam("showYouTubeNewSubscriber", true);
const showYouTubeSuperChats             = getURLParam("showYouTubeSuperChats", true);
const showYouTubeSuperStickers          = getURLParam("showYouTubeSuperStickers", true);
const showYouTubeSuperStickerGif        = getURLParam("showYouTubeSuperStickerGif", true);
const showYouTubeMemberships            = getURLParam("showYouTubeMemberships", true);
const showYouTubeGiftMemberships        = getURLParam("showYouTubeGiftMemberships", true);
const showYouTubeMembershipsTrain       = getURLParam("showYouTubeMembershipsTrain", true);
const showYouTubeJewels                 = getURLParam("showYouTubeJewels", true);
const showYouTubeStatistics             = getURLParam("showYouTubeStatistics", true);

const youtubeJewelsComboState = new Map();
const youTubeBridgeStatus = {};
const youTubeBridgeState = {
    state: 'off',
    channel: '',
    channelId: '',
    videoId: '',
    title: '',
    viewers: 0,
    likes: 0
};

let youTubeCustomEmotes = [];
let youTubeBTTVEmotes = [];

userColors.set('youtube', new Map());

const youtubeStatistics = `
    <div class="platform youtube" id="youtube" style="display: none;">
        <img src="js/modules/youtube/images/logo-youtube.svg" alt="">
        <span class="viewers"><i class="fa-solid fa-user"></i> <span>0</span></span>
        <span class="likes"><i class="fa-solid fa-thumbs-up"></i> <span>0</span></span>
        <span class="title"></span>
    </div>
`;

// YOUTUBE EVENTS HANDLERS

const youtubeMessageHandlers = {
    'YouTube.Message': (response) => {
        youTubeChatMessage(response.data);
    },
    'YouTube.NewSubscriber': (response) => {
        youTubeNewSubscriberMessage(response.data);
    },
    'YouTube.NewSponsorOnlyStarted': (response) => {
    },
    'YouTube.NewSponsorOnlyEnded': (response) => {
    },
    'YouTube.SuperChat': (response) => {
        youTubeSuperChatMessage(response.data);
    },
    'YouTube.SuperSticker': (response) => {
        youTubeSuperStickerMessage(response.data);
    },
    'YouTube.NewSponsor': (response) => {
        youTubeNewSponsorMessage(response.data);
    },
    'YouTube.MemberMileStone': (response) => {
        youTubeNewSponsorMessage(response.data);
    },
    'YouTube.MembershipGift': (response) => {
        youTubeGiftBombMessage(response.data);
    },
    'YouTube.GiftMembershipReceived': (response) => {
        youTubeGiftBombReceivedMessage(response.data);
    },
    'YouTube.JewelsGifted': (response) => {
        youTubeJewels(response.data);
    },

    'YouTube.StatisticsUpdated': (response) => {
        youTubeUpdateStatistics(response.data);
    },
    'YouTube.BroadcastUpdated': (response) => {
        youTubeAddStatistics(response.data);
    },

    
    'YouTube.UserTimedout': (response) => {
        youTubeUserBanned(response.data);
    },

    
    'YouTube.UserBanned': (response) => {
        youTubeUserBanned(response.data);
    },


    'YouTube.BroadcastEnded': (response) => {
        
        if ((showYouTubeStatistics == true) && (showPlatformStatistics == true)) {
            document.querySelector('#statistics').insertAdjacentHTML('beforeend', youtubeStatistics);
            document.querySelector('#youtube').style.display = '';
        }
        
    }
};


function sanitizeYouTubeAssetUrl(raw) {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (!trimmed || /[\s"'<>]/.test(trimmed)) return '';
    if (/^https?:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed)) return trimmed;
    return '';
}

function getYouTubeBridgeBroadcast() {
    const id = youTubeBridgeState.videoId || youTubeBridgeState.channelId || 'live';
    return {
        id: id,
        channelId: youTubeBridgeState.channelId || '',
        title: youTubeBridgeState.title || '',
        status: youTubeBridgeState.state === 'connected' ? 'live' : 'offline',
        tags: []
    };
}

function adaptYouTubeBridgeEvent(raw, options = {}) {
    const src = (raw && typeof raw === 'object') ? raw : {};
    const userId = String(src.userId || src.uniqueId || createRandomString(12));
    const uniqueId = String(src.uniqueId || userId);
    const name = String(src.nickname || uniqueId || 'YouTube User');
    const eventId = String(src.msgId || createRandomString(24));
    const isSponsor = Boolean(src.isMember || src.isSubscriber);
    const isMilestone = Boolean(src.isMilestone && Number(src.months) > 0);
    const rawMessage = String(src.comment ?? src.message ?? '');
    const amountText = String(
        src.formatted_amount ||
        (src.amount != null && src.amount !== '' ? `${src.currency ? src.currency + ' ' : ''}${src.amount}` : '')
    );
    const stickerUrl = sanitizeYouTubeAssetUrl(src.stickerUrl || '');
    const userUrl = (userId.startsWith('UC') && !userId.startsWith('UC_SIM_'))
        ? `https://www.youtube.com/channel/${encodeURIComponent(userId)}`
        : (uniqueId ? `https://www.youtube.com/@${encodeURIComponent(uniqueId.replace(/^@+/, ''))}` : '#');
    const emotes = Array.isArray(src.emotes)
        ? src.emotes
            .map(e => ({
                name: String(e?.shortcut || e?.name || e?.emoteId || ''),
                imageUrl: sanitizeYouTubeAssetUrl(e?.imageUrl || e?.emoteImageUrl || '')
            }))
            .filter(e => e.name && e.imageUrl)
        : [];

    return {
        eventId: eventId,
        broadcast: getYouTubeBridgeBroadcast(),
        user: {
            id: userId,
            name: name,
            url: userUrl,
            profileImageUrl: sanitizeYouTubeAssetUrl(src.profilePictureUrl || '') || 'images/youtube-default-user-pfp.jpg',
            isSponsor: isSponsor,
            isModerator: Boolean(src.isModerator),
            isVerified: Boolean(src.isVerified),
            isOwner: Boolean(src.isOwner)
        },
        message: options.milestoneOnlyMessage ? (isMilestone ? rawMessage : '') : rawMessage,
        amount: amountText,
        months: isMilestone ? Number(src.months) : 1,
        count: Math.max(1, Math.floor(Number(src.giftCount) || 1)),
        sticker: stickerUrl ? { imageUrl: stickerUrl } : null,
        emotes: options.skipEmotes ? [] : emotes
    };
}

function syncYouTubeBridgeStats() {
    if (showPlatformStatistics == false || showYouTubeStatistics == false) return;
    if (youTubeBridgeState.state !== 'connected') return;
    youTubeUpdateStatistics({
        broadcast: getYouTubeBridgeBroadcast(),
        concurrentViewers: Math.max(0, Number(youTubeBridgeState.viewers) || 0),
        likeCount: Math.max(0, Number(youTubeBridgeState.likes) || 0)
    });
}

function handleYouTubeBridgeMessage(data) {
    if (!data || typeof data !== 'object') return;

    if (data.type === 'status' && data.youtube && typeof data.youtube === 'object') {
        const yt = data.youtube;
        const prevState = youTubeBridgeState.state;
        const prevId = youTubeBridgeState.videoId || youTubeBridgeState.channelId || 'live';
        if (typeof yt.channel === 'string' && yt.channel) youTubeBridgeState.channel = yt.channel;
        if (typeof yt.channelId === 'string' && yt.channelId) youTubeBridgeState.channelId = yt.channelId;
        if (typeof yt.videoId === 'string' && yt.videoId) youTubeBridgeState.videoId = yt.videoId;
        if (typeof yt.title === 'string' && yt.title) youTubeBridgeState.title = yt.title;
        if (typeof yt.viewers === 'number' && yt.viewers >= 0) youTubeBridgeState.viewers = yt.viewers;
        if (typeof yt.likes === 'number' && yt.likes >= 0) youTubeBridgeState.likes = yt.likes;
        youTubeBridgeState.state = String(yt.state || 'off');

        if (youTubeBridgeState.state === 'connected') {
            syncYouTubeBridgeStats();
        } else if (prevState === 'connected') {
            youTubeAddStatistics({ status: 'complete', id: prevId, title: youTubeBridgeState.title, tags: [] });
        }
        return;
    }

    const ytData = data.data;
    if (data.type !== 'youtube' && ytData?.platform !== 'youtube') return;
    if (!ytData || typeof ytData !== 'object') return;

    console.debug(`[ChatRD][Geseki Bridge][YouTube] ${data.event}`, data);

    switch (data.event) {
        case 'roomOwner':
            youTubeBridgeState.state = 'connected';
            if (typeof ytData.channel === 'string' && ytData.channel) youTubeBridgeState.channel = ytData.channel;
            if (typeof ytData.channelId === 'string' && ytData.channelId) youTubeBridgeState.channelId = ytData.channelId;
            if (typeof ytData.videoId === 'string' && ytData.videoId) youTubeBridgeState.videoId = ytData.videoId;
            if (typeof ytData.title === 'string' && ytData.title) youTubeBridgeState.title = ytData.title;
            if (typeof ytData.viewers === 'number' && ytData.viewers >= 0) youTubeBridgeState.viewers = ytData.viewers;
            if (typeof ytData.likes === 'number' && ytData.likes >= 0) youTubeBridgeState.likes = ytData.likes;
            syncYouTubeBridgeStats();
            break;
        case 'roomUser':
            if (typeof ytData.viewerCount === 'number' && ytData.viewerCount >= 0) {
                youTubeBridgeState.state = 'connected';
                youTubeBridgeState.viewers = ytData.viewerCount;
                syncYouTubeBridgeStats();
            }
            break;
        case 'like':
            youTubeBridgeState.state = 'connected';
            if (typeof ytData.totalLikes === 'number' && ytData.totalLikes >= 0) {
                youTubeBridgeState.likes = ytData.totalLikes;
            } else if (typeof ytData.likeCount === 'number' && ytData.likeCount > 0) {
                youTubeBridgeState.likes = Math.max(0, Number(youTubeBridgeState.likes) || 0) + ytData.likeCount;
            }
            syncYouTubeBridgeStats();
            break;
        case 'chat':
            youTubeChatMessage(adaptYouTubeBridgeEvent(ytData));
            break;
        case 'superchat':
            youTubeSuperChatMessage(adaptYouTubeBridgeEvent(ytData));
            break;
        case 'supersticker':
            youTubeSuperStickerMessage(adaptYouTubeBridgeEvent(ytData, { skipEmotes: true }));
            break;
        case 'membership':
            youTubeNewSponsorMessage(adaptYouTubeBridgeEvent(ytData, { milestoneOnlyMessage: true }));
            break;
        case 'giftMembership':
            youTubeGiftBombMessage(adaptYouTubeBridgeEvent(ytData, { skipEmotes: true }));
            break;
        case 'moderation':
            if (ytData.userId) {
                youTubeUserBanned({
                    targetUser: {
                        id: String(ytData.userId),
                        name: String(ytData.nickname || ytData.uniqueId || ytData.userId),
                        login: String(ytData.uniqueId || '')
                    },
                    moderator: { name: 'YouTube' }
                });
            }
            break;
    }
}

async function youtubeConnection() {
    const bridgeWebSocketURL = 'ws://localhost:47800/';
    const reconnectDelay = 10000;
    let errorLogged = false;

    function connect() {
        const ws = new WebSocket(bridgeWebSocketURL);
        window.gesekiYouTubeWebSocket = ws;

        ws.onopen = () => {
            try {
                ws.send(JSON.stringify({ type: 'subscribe', events: ['youtube', 'status'] }));
            } catch (e) {}
            console.debug('[ChatRD][Geseki Bridge][YouTube] Connected successfully.');
            errorLogged = false;

            notifySuccess({
                title: 'ChatRD YouTube (Geseki Bridge)',
                text: ''
            });

            youTubeBridgeStatus.connected = true;
            youTubeBridgeStatus.disconnected = false;
            youTubeBridgeStatus.error = false;
        };

        ws.onmessage = (response) => {
            let data;
            try {
                data = JSON.parse(response.data);
            } catch (e) {
                return;
            }
            handleYouTubeBridgeMessage(data);
        };

        ws.onclose = () => {
            setTimeout(() => {
                connect();
            }, reconnectDelay);

            if (youTubeBridgeStatus.disconnected == false) {
                notifyError({
                    title: 'ChatRD YouTube disconnected',
                    text: ''
                });
            }

            youTubeBridgeStatus.connected = false;
            youTubeBridgeStatus.disconnected = true;
            youTubeBridgeStatus.error = true;
        };

        ws.onerror = (error) => {
            if (!errorLogged) {
                console.error('[ChatRD][Geseki Bridge][YouTube] Connection error:', error);
                if (youTubeBridgeStatus.error == false) {
                    notifyError({
                        title: 'ChatRD YouTube connection error',
                        text: ''
                    });
                }
                errorLogged = true;
            }

            if (ws.readyState !== WebSocket.CLOSED) {
                ws.close();
            }

            youTubeBridgeStatus.connected = false;
            youTubeBridgeStatus.disconnected = true;
            youTubeBridgeStatus.error = true;
        };

        return ws;
    }

    return connect();
}


document.addEventListener('DOMContentLoaded', () => {
    if (!showYoutube) return;

    if ((showYouTubeStatistics == true) && (showPlatformStatistics == true)) {
        document.querySelector('#statistics').insertAdjacentHTML('beforeend', youtubeStatistics);
        document.querySelector('#youtube').style.display = '';
    }

    if (youtubeService === 'streamerbot') {
        waitForStreamerBot('YouTube').then(() => {
            registerPlatformHandlersToStreamerBot(youtubeMessageHandlers, '[ChatRD][YouTube]');
        });
    } else {
        youtubeConnection();
    }
});




// ---------------------------
// YOUTUBE EVENT FUNCTIONS

async function youTubeChatMessage(data) {
    
    if (showYouTubeMessages == false) return;
    if (ignoreUserList.includes(data.user.name.toLowerCase())) return;
    if (data.message.startsWith("!") && excludeCommands == true) return;

	const template = chatTemplate;
	const clone = template.content.cloneNode(true);
    const messageId = data.eventId;
    const userId = data.user.id;
    const broadcastId = data.broadcast.id;

    const root = clone.querySelector(".item");
    root.dataset.broadcast = broadcastId;

    const {
        'first-message': firstMessage,
        'shared-chat': sharedChat,
        
        header,
        timestamp,
        platform,
        badges,
        avatar,
        pronouns: pronoun,
        user,
        
        reply,
        'actual-message': message
    } = Object.fromEntries(
        [...clone.querySelectorAll('[class]')]
            .map(el => [el.className, el])
    );

    const classes = ['youtube', 'msg'];
    const roles = []; 

    const verticalTags = ["vertical", "shorts"];
    const isVertical = (data.broadcast?.tags || []).some(item =>
        verticalTags.some(target => item.toLowerCase() === target.toLowerCase())
    );

    if (isVertical) { classes.push('youtube-vertical'); }

    const [badgeList] = await Promise.all([
        getYouTubeBadges(data)
    ]);

    header.remove();
    firstMessage.remove();
    sharedChat.remove();
    reply.remove();
    pronoun.remove();

    

    const youtubeStreamer = streamerInfo?.get?.platforms?.youtube?.broadcastUserName || youTubeBridgeState.channel || '';

    if (youtubeStreamer && data.message.toLowerCase().includes( youtubeStreamer.toLowerCase() )) {
        classes.push('streamer-mentioned');
    }



    var color = await createRandomColor('youtube', data.user.name);
    
    

    const userLinkElement = user.querySelector('a');
    const userLink = `${data.user.url}`;

    userLinkElement.href = userLink;
    userLinkElement.target = '_blank';
    userLinkElement.style = `--user-color: ${color}`;
    userLinkElement.textContent = data.user.name;
    userLinkElement.title = `${data.user.name} @ ${userLink}`;

    message.textContent = data.message;
    await getYouTubeEmotes(data, message);

    if (showAvatar) {
        const avatarImg = document.createElement('img');
        avatarImg.src = sanitizeYouTubeAssetUrl(data.user.profileImageUrl) || 'images/youtube-default-user-pfp.jpg';
        avatar.replaceChildren(avatarImg);
    } else {
        avatar.remove();
    }
    if (showBadges) badges.innerHTML = badgeList; else badges.remove();

    if (data.user.isSponsor) { roles.push('sponsor'); }
    if (data.user.isModerator) { roles.push('moderator'); }
    if (data.user.isVerified) { classes.push('verified'); }
    if (data.user.isOwner) {
        roles.push('streamer');
        userLinkElement.style = `--user-color: #000000`;
    }

    if (roles.length == 0) roles.push('user');
    classes.push(...roles);

    addMessageItem('youtube', clone, classes, userId, messageId);
}



async function youTubeNewSubscriberMessage(data) {

    if (showTwitchFollows == false) return;

    const template = eventTemplate;
	const clone = template.content.cloneNode(true);
    const messageId = createRandomString(40);
    const userId = data.id;

    const {
        header,
        platform,
        user,
        action,
        value,
        'actual-message': message
    } = Object.fromEntries(
        [...clone.querySelectorAll('[class]')]
            .map(el => [el.className, el])
    );

    const classes = ['youtube', 'new-subscriber'];

    header.remove();
    //message.remove();
    value.remove();

    const userLinkElement = user.querySelector('a');
    const userLink = `${data.url}`;

    userLinkElement.href = userLink;
    userLinkElement.target = '_blank';
    userLinkElement.textContent = data.name;
    userLinkElement.title = `${data.name} @ ${userLink}`;

    action.innerHTML = tRD('youtube.new_subscriber_action');

    addEventItem('youtube', clone, classes, userId, messageId);
}




async function youTubeSuperChatMessage(data) {

    if (showYouTubeSuperChats == false) return;

    const template = eventTemplate;
	const clone = template.content.cloneNode(true);
    const messageId = data.eventId;
    const userId = data.user.id;

    const {
        header,
        platform,
        user,
        action,
        value,
        'actual-message': message
    } = Object.fromEntries(
        [...clone.querySelectorAll('[class]')]
            .map(el => [el.className, el])
    );

    const classes = ['youtube', 'superchat'];

    const verticalTags = ["vertical", "shorts"];
    const isVertical = (data.broadcast?.tags || []).some(item =>
        verticalTags.some(target => item.toLowerCase() === target.toLowerCase())
    );

    if (isVertical) { classes.push('youtube-vertical'); }

    header.remove();

    
    const userLinkElement = user.querySelector('a');
    const userLink = `${data.user.url}`;

    userLinkElement.href = userLink;
    userLinkElement.target = '_blank';
    userLinkElement.textContent = data.user.name;
    userLinkElement.title = `${data.user.name} @ ${userLink}`;


    action.innerHTML = tRD('youtube.superchat_action');
    const amountEl = document.createElement('strong');
    amountEl.textContent = data.amount || '';
    value.replaceChildren(amountEl);

    message.textContent = data.message;
    await getYouTubeEmotes(data, message);

    addEventItem('youtube', clone, classes, userId, messageId);
}

async function youTubeSuperStickerMessage(data) {
    
    if (showYouTubeSuperStickers == false) return;

    const template = eventTemplate;
	const clone = template.content.cloneNode(true);
    const messageId = data.eventId;
    const userId = data.user.id;

    const {
        header,
        platform,
        user,
        action,
        value,
        'actual-message': message
    } = Object.fromEntries(
        [...clone.querySelectorAll('[class]')]
            .map(el => [el.className, el])
    );

    const classes = ['youtube', 'sticker'];

    const verticalTags = ["vertical", "shorts"];
    const isVertical = (data.broadcast?.tags || []).some(item =>
        verticalTags.some(target => item.toLowerCase() === target.toLowerCase())
    );

    if (isVertical) { classes.push('youtube-vertical'); }

    if (showYouTubeSuperStickerGif == true) {
        const youtubeStickerUrl = sanitizeYouTubeAssetUrl(await getYouTubeStickerImage(data));
        if (youtubeStickerUrl) {
            const stickerImg = document.createElement('img');
            stickerImg.src = youtubeStickerUrl;
            stickerImg.className = 'sticker';
            header.replaceChildren(stickerImg);
        } else {
            header.remove();
        }
    }
    else {
        header.remove();
    }
    
    const userLinkElement = user.querySelector('a');
    const userLink = `${data.user.url}`;

    userLinkElement.href = userLink;
    userLinkElement.target = '_blank';
    userLinkElement.textContent = data.user.name;
    userLinkElement.title = `${data.user.name} @ ${userLink}`;

    action.innerHTML = tRD('youtube.supersticker_action');

    const amountEl = document.createElement('strong');
    amountEl.textContent = `(${data.amount || ''})`;
    value.replaceChildren(amountEl);
    
    message.remove();

    addEventItem('youtube', clone, classes, userId, messageId);
}



async function youTubeNewSponsorMessage(data) {
    
    if (showYouTubeMemberships == false) return;

    const template = eventTemplate;
	const clone = template.content.cloneNode(true);
    const messageId = data.eventId;
    const userId = data.user.id;

    const {
        header,
        platform,
        user,
        action,
        value,
        'actual-message': message
    } = Object.fromEntries(
        [...clone.querySelectorAll('[class]')]
            .map(el => [el.className, el])
    );

    const classes = ['youtube', 'sponsor'];

    const verticalTags = ["vertical", "shorts"];
    const isVertical = (data.broadcast?.tags || []).some(item =>
        verticalTags.some(target => item.toLowerCase() === target.toLowerCase())
    );

    if (isVertical) { classes.push('youtube-vertical'); }

    header.remove();

    
    const userLinkElement = user.querySelector('a');
    const userLink = `${data.user.url}`;

    userLinkElement.href = userLink;
    userLinkElement.target = '_blank';
    userLinkElement.textContent = data.user.name;
    userLinkElement.title = `${data.user.name} @ ${userLink}`;


    action.innerHTML = tRD('youtube.sponsor_action');

    //var months = data.months > 1 ? 'months' : 'month';
    var months = formatSubMonthDuration( (data.months ?? 1) );
    value.innerHTML = `<strong>${months}</strong>`;

    if (data.message) {
        message.textContent = data.message;
        await getYouTubeEmotes(data, message);
    }
    else { message.remove(); }

    addEventItem('youtube', clone, classes, userId, messageId);
}





async function youTubeGiftBombMessage(data) {
    
    if (showYouTubeMemberships == false || showYouTubeGiftMemberships == false) return;

    const template = eventTemplate;
	const clone = template.content.cloneNode(true);
    const messageId = data.eventId;
    const userId = data.user.id;

    const {
        header,
        platform,
        user,
        action,
        value,
        'actual-message': message
    } = Object.fromEntries(
        [...clone.querySelectorAll('[class]')]
            .map(el => [el.className, el])
    );

    const classes = ['youtube', 'giftbomb'];

    const verticalTags = ["vertical", "shorts"];
    const isVertical = (data.broadcast?.tags || []).some(item =>
        verticalTags.some(target => item.toLowerCase() === target.toLowerCase())
    );

    if (isVertical) { classes.push('youtube-vertical'); }

    header.remove();

    
    const userLinkElement = user.querySelector('a');
    const userLink = `${data.user.url}`;

    userLinkElement.href = userLink;
    userLinkElement.target = '_blank';
    userLinkElement.textContent = data.user.name;
    userLinkElement.title = `${data.user.name} @ ${userLink}`;


    action.innerHTML = tRD('youtube.giftbomb_action');

    var count = data.count > 1 ? tRD('youtube.giftbomb_plural') : tRD('youtube.giftbomb_singular');
    value.innerHTML = `<strong>${data.count} ${count}</strong>${tRD('youtube.giftbomb_suffix')}`;

    message.remove();

    addEventItem('youtube', clone, classes, userId, messageId);
}



async function youTubeGiftBombReceivedMessage(data) {
    
    if (showYouTubeMemberships == false || showYouTubeGiftMemberships == false || showYouTubeMembershipsTrain == false) return;

    const template = eventTemplate;
	const clone = template.content.cloneNode(true);
    const messageId = data.eventId;
    const userId = data.user.id;

    const {
        header,
        platform,
        user,
        action,
        value,
        'actual-message': message
    } = Object.fromEntries(
        [...clone.querySelectorAll('[class]')]
            .map(el => [el.className, el])
    );

    const classes = ['youtube', 'giftbomb'];

    const verticalTags = ["vertical", "shorts"];
    const isVertical = (data.broadcast?.tags || []).some(item =>
        verticalTags.some(target => item.toLowerCase() === target.toLowerCase())
    );

    if (isVertical) { classes.push('youtube-vertical'); }

    header.remove();

    
    const userLinkElement = user.querySelector('a');
    const userLink = `${data.gifter.url}`;

    userLinkElement.href = userLink;
    userLinkElement.target = '_blank';
    userLinkElement.textContent = data.gifter.name;
    userLinkElement.title = `${data.gifter.name} @ ${userLink}`;

    
    action.innerHTML = tRD('youtube.giftbomb_received_action');
    value.innerHTML = `<strong>${escapeHTML(data.user.name)}</strong>`;

    message.remove();

    addEventItem('youtube', clone, classes, userId, messageId);
}



async function youTubeJewels(data) {

    if (showYouTubeJewels == false) return;

    const jewelsKey = `${data.user.id}::${data.name}`;
    const jewelsDurationMs = Math.round(data.duration.seconds * 1000);
    const jewelsCount = youtubeJewelsComboState.get(jewelsKey);

    if (jewelsCount) { clearTimeout(jewelsCount.timer); }

    const jewelsCountdown = setTimeout(() => {

        const jewelsFinalState = youtubeJewelsComboState.get(jewelsKey);
        youtubeJewelsComboState.delete(jewelsKey);

        if (jewelsFinalState) {

            const template = eventTemplate;
            const clone = template.content.cloneNode(true);
            const messageId = data.eventId;
            const userId = data.user.id;

            const {
                header,
                platform,
                user,
                action,
                value,
                'actual-message': message
            } = Object.fromEntries(
                [...clone.querySelectorAll('[class]')]
                    .map(el => [el.className, el])
            );

            const classes = ['youtube', 'jewel'];

            header.remove();

            const userLinkElement = user.querySelector('a');
            const userLink = `${data.user.url}`;

            userLinkElement.href = userLink;
            userLinkElement.target = '_blank';
            userLinkElement.textContent = data.user.name;
            userLinkElement.title = `${data.user.name} @ ${userLink}`;

            action.innerHTML = tRD('youtube.jewels_action', { count: data.comboCount, name: data.name });

            const rotateDeg = (Math.random() * 60 - 30).toFixed(1) + 'deg';
            
            const giftHtml = renderGiftEventSuffix({
                image : `<img  style="--rotateGift: ${rotateDeg}" src="${data.url}" alt="${data.name}">`, 
                value : `<i class="fa-regular fa-gem"></i> ${ Math.floor(data.comboCount * data.jewelsAmount) }`
            });

            value.innerHTML = giftHtml;

            message.remove();

            addEventItem('youtube', clone, classes, userId, messageId);

        }
    }, jewelsDurationMs);

    youtubeJewelsComboState.set(jewelsKey, { timer: jewelsCountdown, lastData: data });
}



async function youTubeUserBanned(data) {
    const rawTargetId = String(data.targetUser?.id || '');
    const safeTargetSelector = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
        ? CSS.escape(rawTargetId)
        : rawTargetId.replace(/["\\]/g, '\\$&');
    if (safeTargetSelector) {
        chatContainer.querySelectorAll(`[data-user="${safeTargetSelector}"]:not(.event)`).forEach(element => {
            if (element.parentNode) element.parentNode.remove();
        });
    }


    if (!chatField) return;

    const template = eventTemplate;
	const clone = template.content.cloneNode(true);
    const messageId = createRandomString(40);
    const userId = createRandomString(40);

    const {
        header,
        platform,
        user,
        action,
        value,
        'actual-message': message
    } = Object.fromEntries(
        [...clone.querySelectorAll('[class]')]
            .map(el => [el.className, el])
    );

    const classes = ['youtube', 'hidden-event', 'user-banned'];

    const targetId = data.targetUser.id;
    const targetUser = data.targetUser.name;
    const targetLogin = data.targetUser.login;

    const userLinkElement = user.querySelector('a');
    const userLink = `https://www.youtube.com/channel/${targetId}`;

    userLinkElement.href = userLink;
    userLinkElement.target = '_blank';
    userLinkElement.textContent = targetUser;
    userLinkElement.title = `${targetUser} @ ${userLink}`;

    header.remove();
    value.remove();
    const modStrong = document.createElement('strong');
    modStrong.textContent = String(data.moderator?.name || 'YouTube');
    action.replaceChildren(
        document.createTextNode('was timed out/banned by '),
        modStrong,
        document.createTextNode('.')
    );

    addHiddenEventItem('youtube', clone, classes, userId, messageId);
}



async function youTubeAddStatistics(data) {
    
    if (showPlatformStatistics == false || showYouTubeStatistics == false) return;
    
    const status = data.status;
    const id = String(data.id || 'live').replace(/[^a-zA-Z0-9_-]/g, '') || 'live';
    const title = data.title || '';
    const elementId = `youtubeStream-${id}`;

    const tags = Array.isArray(data.broadcast?.tags)
        ? data.broadcast.tags
        : (Array.isArray(data.tags) ? data.tags : []);

    if (status == 'live') {

        const original = document.querySelector('#statistics #youtube');
        if (original) original.remove();

        if (!document.querySelector( `#${elementId}` )) {
            let youtubeStatisticsHTML = youtubeStatistics.replace(`id="youtube"`, `id="${elementId}"`);
            
            const verticalTags = ["vertical", "shorts"];
            const isVertical = tags.some(item =>
                verticalTags.some(target => item.toLowerCase() === target.toLowerCase())
            );

            if (isVertical) {
                youtubeStatisticsHTML = youtubeStatisticsHTML.replace('logo-youtube.svg', 'logo-youtube-vertical.svg');
            }

            document.querySelector('#statistics').insertAdjacentHTML('beforeend', youtubeStatisticsHTML);

            const streamelement = document.querySelector(`#${elementId}`);
            const streamtitle = streamelement.querySelector(`#${elementId} .title`);
            
            streamtitle.textContent = title;
            streamelement.setAttribute('title', title);
            
            if (showYouTubeStatistics == true) {
                for (const el of document.querySelectorAll('.youtube')) {
                    el.style.display = '';
                }
            }
        }
        else {
            document.querySelector(`#${elementId} .title`).textContent = title;
        }
    }

    else if (status == 'complete') {
        const streamelement = document.querySelector(`#${elementId}`);
        if (streamelement) streamelement.remove();

        const youtubeStreamBoxes = document.querySelectorAll('.youtube').length;

        if (youtubeStreamBoxes == 0) {
            document.querySelector('#statistics').insertAdjacentHTML('beforeend', youtubeStatistics);
            document.querySelector('#youtube').style.display = '';
        }
    }
}


async function youTubeUpdateStatistics(data) {
    
    if (showPlatformStatistics == false || showYouTubeStatistics == false) return;
    
    const id = String(data.broadcast?.id || 'live').replace(/[^a-zA-Z0-9_-]/g, '') || 'live';
    const viewersRaw = Math.max(0, Number(data.concurrentViewers) || 0);
    const likesRaw = Math.max(0, Number(data.likeCount) || 0);
    const viewers = formatNumber(viewersRaw);
    const likes = formatNumber(likesRaw);

    youTubeAddStatistics({
        status: data.broadcast?.status || 'live',
        id: id,
        title: data.broadcast?.title || '',
        tags: data.broadcast?.tags || []
    });

    const span = document.querySelector(`#statistics #youtubeStream-${id} .viewers span`);
    if (span) {
        span.textContent = viewers;
        span.dataset.viewers = viewersRaw;
    }

    const likesSpan = document.querySelector(`#statistics #youtubeStream-${id} .likes span`);
    if (likesSpan) likesSpan.textContent = likes;

    combinedViewerStatistics();
}




        







// ---------------------------
// YOUTUBE UTILITY FUNCTIONS


async function getYouTubeEmotes(data, messageElement) {
    let message = String(data.message || '');
    const channelId = data.broadcast?.channelId;
    const hasInlineEmotes = Array.isArray(data.emotes) && data.emotes.length > 0;
    if (!message || (!channelId && !hasInlineEmotes)) return;

    const canUseStreamerBot = typeof streamerBotClient !== 'undefined' &&
        streamerBotClient &&
        typeof streamerBotStatus !== 'undefined' &&
        streamerBotStatus.connected === true &&
        typeof streamerBotClient.getGlobals === 'function';

    if (channelId && youTubeCustomEmotes.length == 0 && canUseStreamerBot) {
        streamerBotClient.getGlobals().then((getglobals) => {
            const rawVal = getglobals?.variables?.chatrdytcustomemotes?.value;
            if (!rawVal) return;
            youTubeCustomEmotes = JSON.parse(JSON.parse(rawVal));
            console.debug('[ChatRD][YouTube] Getting YouTube Emotes from Streamer.Bot', youTubeCustomEmotes);
        }).catch(() => {});
    }

    if (channelId && youTubeBTTVEmotes.length === 0) {
        try {
            const res = await fetch(`https://api.betterttv.net/3/cached/users/youtube/${channelId}`);
            const emoteData = await res.json();
            console.debug('[ChatRD][YouTube] Getting BTTV Channel Emotes', `https://api.betterttv.net/3/cached/users/youtube/${channelId}`, emoteData);
            youTubeBTTVEmotes = [
                ...(emoteData.sharedEmotes || []),
                ...(emoteData.channelEmotes || [])
            ];
            if (youTubeBTTVEmotes.length === 0) {
                console.debug('[ChatRD][YouTube] No BTTV Emotes found. Setting fake data so we avoid fetching the emotes again.');
                youTubeBTTVEmotes = [
                    { code: 'fakeemote', id: 'fakeemote' }
                ];
            }
        }
        catch (err) {
            console.warn("[ChatRD][YouTube] Failed to load BTTV emotes:", err);
        }
    }

    function getTwemojiUrl(emoji) {
        const codePoints = Array.from(emoji).map(c => c.codePointAt(0).toString(16));
        let fileName = codePoints.join('-');
        fileName = fileName.replace(/-fe0f/g, ''); // remove FE0F
        return `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${fileName}.png`;
    }

    messageElement.replaceChildren();

    const emoteMap = new Map();

    emoteMap.set(':awesome:', 'https://yt3.ggpht.com/xqqFxk7nC5nYnjy0oiSPpeWX4yu4I-ysb3QJMOuVml8dHWz82FvF8bhGVjlosZRIG_XxHA=w48-h48-c-k-nd');

    for (const emote of youTubeBTTVEmotes) {
        emoteMap.set(emote.code, `https://cdn.betterttv.net/emote/${emote.id}/1x`);
    }

    if (data.emotes) {
        for (const emote of data.emotes) {
            let emoteUrl = emote.imageUrl;
            if (String(emote.type || "").toLowerCase() === "twemoji") {
                emoteUrl = getTwemojiUrl(emote.name);
            }
            emoteUrl = sanitizeYouTubeAssetUrl(emoteUrl);
            if (!emoteUrl) continue;
            emoteMap.set(emote.name, emoteUrl);
        }
    }

    if (data.user.isSponsor === true || data.user.isOwner === true) {
        for (const [name, url] of Object.entries(youTubeCustomEmotes)) {
            emoteMap.set(`:${name}:`, url);
        }
    }

    const tokenRegex = /(:[a-zA-Z0-9_\-]+:)|([\p{Emoji_Presentation}\p{Extended_Pictographic}])/gu;
    let parts = [];
    let lastIndex = 0;

    for (const match of message.matchAll(tokenRegex)) {
        if (match.index > lastIndex) {
            parts.push(message.slice(lastIndex, match.index));
        }
        parts.push(match[0]);
        lastIndex = match.index + match[0].length;
    }
    if (lastIndex < message.length) {
        parts.push(message.slice(lastIndex));
    }

    for (const part of parts) {
        if (emoteMap.has(part)) {
            const img = document.createElement('img');
            img.src = emoteMap.get(part);
            img.alt = part;
            img.className = 'emote';
            img.onerror = () => img.replaceWith(document.createTextNode(part));
            messageElement.appendChild(img);
        } else {
            messageElement.appendChild(document.createTextNode(part));
        }
    }
}





// ChatGPT created this. :)
async function getYouTubeStickerImage(data) {
    const stack = [data];

    while (stack.length) {
        const current = stack.pop();

        if (current && typeof current === 'object') {
            if ('imageUrl' in current && typeof current.imageUrl === 'string') {
                return current.imageUrl;
            }

            for (const key in current) {
                if (Object.hasOwn(current, key)) {
                    stack.push(current[key]);
                }
            }
        }
    }

    return null;
}

async function getYouTubeBadges(data) {
    const {
        user: {
            isVerified,
            isSponsor,
            isModerator,
            isOwner,
        }
    } = data;

    let badgesHTML = [
        isVerified && '<span class="badge verified"><i class="fa-solid fa-check"></i></span>',
        isSponsor && '<span class="badge member"><i class="fa-solid fa-star"></i></span>',
        isModerator && '<span class="badge mod"><i class="fa-solid fa-shield"></i></span>',
        isOwner && '<span class="badge owner"><i class="fa-solid fa-video"></i></span>',
    ].filter(Boolean).join('');

    return badgesHTML;
}
var shareImageButton = document.querySelector('#share-image-button');
var createPostArea = document.querySelector('#create-post');
var closeCreatePostModalButton = document.querySelector('#close-create-post-modal-btn');
var sharedMomentsArea = document.querySelector('#shared-moments');
var form = document.querySelector('form');
var titleInput = document.querySelector('#title');
var locationInput = document.querySelector('#location');
var deferredPrompt;


function openCreatePostModal() {
    //    createPostArea.style.display = 'block';
    createPostArea.style.transform = 'translateY(0)';
    if (deferredPrompt) {
        deferredPrompt.prompt();

        deferredPrompt.userChoice.then(function (choiceResult) {
            console.log(choiceResult.outcome);

            if (choiceResult.outcome === 'dismissed') {
                console.log('User cancelled installation');
            } else {
                console.log('User added to home screen');
            }
        });

        deferredPrompt = null;
    }
}

function closeCreatePostModal() {
    createPostArea.style.transform = 'translateY(-100%)';
}

shareImageButton.addEventListener('click', openCreatePostModal);

closeCreatePostModalButton.addEventListener('click', closeCreatePostModal);

function clearCards() {
    while (sharedMomentsArea.hasChildNodes()) {
        sharedMomentsArea.removeChild(sharedMomentsArea.lastChild);
    }
}

function createCard(post) {
    var cardWrapper = document.createElement('div');
    cardWrapper.className = 'shared-moment-card mdl-card mdl-shadow--2dp';
    cardWrapper.style.margin = '10px auto';
    var cardTitle = document.createElement('div');
    cardTitle.className = 'mdl-card__title';
    cardTitle.style.backgroundImage = 'url("' + post.image + '")';
    cardTitle.style.backgroundSize = 'cover';
    cardTitle.style.backgroundPosition = 'center';
    cardTitle.style.height = '180px';
    cardWrapper.appendChild(cardTitle);
    var cardTitleTextElement = document.createElement('h2');
    cardTitleTextElement.style.color = 'white';
    cardTitleTextElement.className = 'mdl-card__title-text';
    cardTitleTextElement.textContent = post.title;
    cardTitle.appendChild(cardTitleTextElement);
    var cardSupportingText = document.createElement('div');
    cardSupportingText.className = 'mdl-card__supporting-text';
    cardSupportingText.textContent = post.location;
    cardSupportingText.style.textAlign = 'center';
    cardWrapper.appendChild(cardSupportingText);
    componentHandler.upgradeElement(cardWrapper);
    sharedMomentsArea.appendChild(cardWrapper);
}

function updateUI(data) {
    var dataArray = getPosts(data);
    readAllData('sync-posts')
        .then(function (pendingPosts) {
            var postIds = {};
            dataArray.forEach(function (post) {
                if (post.id) {
                    postIds[post.id] = true;
                }
            });
            pendingPosts.forEach(function (post) {
                if (!postIds[post.id]) {
                    dataArray.push(post);
                }
            });
            clearCards();
            for (var i = 0; i < dataArray.length; i++) {
                createCard(dataArray[i]);
            }
        })
        .catch(function (err) {
            console.log('Could not load queued posts for the feed.', err);
            clearCards();
            for (var i = 0; i < dataArray.length; i++) {
                createCard(dataArray[i]);
            }
        });
}

function getPosts(data) {
    if (data === null || data === undefined) {
        return [];
    }
    if (Array.isArray(data)) {
        return data;
    }
    if (!data || typeof data !== 'object') {
        throw new Error('The feed JSON must contain an array or an object of posts.');
    }
    if (data.posts || data.post) {
        return getPosts(data.posts || data.post);
    }
    if ('title' in data && 'image' in data) {
        return [data];
    }
    return Object.keys(data).map(function (key) {
        return data[key];
    }).filter(function (post) {
        return post && typeof post === 'object';
    });
}

var url = 'https://uteqgram-dba21-default-rtdb.firebaseio.com/post.json';
var POSTS_URL = url;
var POST_IMAGE = 'https://firebasestorage.googleapis.com/v0/b/uteqgram-dba21.firebasestorage.app/o/gatoEnojao.jpg?alt=media&token=699addda-af21-4906-bb91-de109bb3c684';
var networkDataReceived = false;

fetch(url)
    .then(function (res) {
        return res.json();
    })
    .then(function (data) {
        networkDataReceived = true;
        console.log("From web", data);
        updateUI(data);
    })
    .catch(function (err) {
        console.log('Could not load posts from Firebase.', err);
    });

if ("caches" in window) {
    caches
        .match(url)
        .then(function (response) {
            if (response) {
                return response.json();
            }
        })
        .then(function (data) {
            console.log("From cache", data);
            if (!networkDataReceived && data) {
                updateUI(data);
            }
        })
        .catch(function (err) {
            console.log('Could not load cached posts.', err);
        });
}


if ('indexedDB' in window) {
    readAllData('posts')
        .then(function (data) {
            if (!networkDataReceived) {
                console.log("From indexedDB", data);
                updateUI(data);
            }
        })
        .catch(function (err) {
            console.log('Could not load locally saved posts.', err);
        });
}

function sendData(post) {
    return fetch(POSTS_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'accept': 'application/json'
        },
        body: JSON.stringify(post)
    })
        .then(function (res) {
            console.log('Sent data', res);
            if (!res.ok) {
                throw new Error('Firebase post request failed with status ' + res.status);
            }
            return deleteItemFromData('sync-posts', post.id);
        })
        .catch(function (err) {
            console.log('Error while sending data', err);
        });
}

function syncQueuedPosts() {
    if (!navigator.onLine) {
        return;
    }

    if ('serviceWorker' in navigator && 'SyncManager' in window) {
        navigator.serviceWorker.ready
            .then(function (sw) {
                return sw.sync.register('sync-new-posts');
            })
            .catch(function (err) {
                console.log('Could not register background synchronization.', err);
                sendQueuedPostsDirectly();
            });
        return;
    }

    sendQueuedPostsDirectly();
}

function sendQueuedPostsDirectly() {
    readAllData('sync-posts')
        .then(function (posts) {
            return Promise.all(posts.map(function (post) {
                return sendData(post);
            }));
        })
        .catch(function (err) {
            console.log('Could not read posts waiting to sync.', err);
        });
}

window.addEventListener('online', syncQueuedPosts);

form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (titleInput.value.trim() === '' || locationInput.value.trim() === '') {
        alert('Please enter valid data!');
        return;
    }
    closeCreatePostModal();
    var post = {
        id: new Date().toISOString(),
        title: titleInput.value.trim(),
        location: locationInput.value.trim(),
        image: POST_IMAGE
    };

    Promise.all([
        writeData('posts', post),
        writeData('sync-posts', post)
    ])
        .then(function () {
            return readAllData('posts');
        })
        .then(function (posts) {
            updateUI(posts);
            titleInput.value = '';
            locationInput.value = '';

            if ('serviceWorker' in navigator && 'SyncManager' in window) {
                navigator.serviceWorker.ready
                    .then(function (sw) {
                        return sw.sync.register('sync-new-posts');
                    })
                    .catch(function (err) {
                        console.log('Could not register background synchronization.', err);
                        if (navigator.onLine) {
                            sendQueuedPostsDirectly();
                        }
                    });
            } else if (navigator.onLine) {
                syncQueuedPosts();
            }
        })
        .catch(function (err) {
            console.log('Could not save post locally for synchronization.', err);
            alert('No se pudo guardar la publicación localmente. Inténtalo de nuevo.');
        });
});
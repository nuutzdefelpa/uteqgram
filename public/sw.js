importScripts('/src/js/idb.js');
importScripts('/src/js/utility.js');
var POSTS_URL = 'https://uteqgram-dba21-default-rtdb.firebaseio.com/post.json';
var POSTS_FEED_URL = POSTS_URL;
var CACHE_STATIC_NAME = 'static-v1.7';
var CACHE_DYNAMIC_NAME = 'dynamic-v1.7';
var STATIC_FILES = ['/',
  '/index.html',
  '/offline.html',
  '/src/js/app.js',
  '/src/js/feed.js',
  '/src/js/idb.js',
  '/src/js/utility.js',
  '/src/css/app.css',
  '/src/css/feed.css',
  '/src/images/main-image.jpg',
  '/src/images/main-image-sm.jpg',
  '/src/images/main-image-lg.jpg',
  'https://fonts.googleapis.com/css?family=Roboto:400,700',
  'https://fonts.googleapis.com/icon?family=Material+Icons',
  'https://cdnjs.cloudflare.com/ajax/libs/material-design-lite/1.3.0/material.indigo-pink.min.css',
];



self.addEventListener('install', function (event) {
  console.log(`[service worekr] Instalando Service Worker ..`, event);
  event.waitUntil(
    caches.open(CACHE_STATIC_NAME)
    .then(function (cache) {
      console.log('[Service Worker] Preaching App Shell');
      return cache.addAll(STATIC_FILES);
    })
  );
});


self.addEventListener('activate', function (event) {
  console.log('[Service Worker] Activating Service Worker ....', event);
  event.waitUntil(
    caches.keys()
    .then(function (keyList) {
      return Promise.all(keyList.map(function (key) {
        if (key !== CACHE_STATIC_NAME && key !== CACHE_DYNAMIC_NAME) {
          console.log('[Service Worker] Removing old cache.', key);
          return caches.delete(key);
        }
      }));
    })
  );
  return self.clients.claim();
});

function isInArray(string, array) {
  var cachePath;
  if (string.indexOf(self.origin) === 0) {
    // request targets domain where we serve the page from (i.e. NOT a CDN)
    cachePath = string.substring(self.origin.length);
  } else {
    // store the full request (for CDNs)
    cachePath = string;
  }
  return array.indexOf(cachePath) > -1;
}



// self.addEventListener('fetch', function (event) {
//   event.respondWith(
//     caches.match(event.request)
//     .then(function (response) {
//       if (response) {
//         return response;
//       } else {
//         return fetch(event.request)
//           .then(function (res) {
//             return caches.open(CACHE_DYNAMIC_NAME)
//               .then(function (cache) {
//                 cache.put(event.request.url, res.clone());
//                 return res;
//               })
//           }) //;
//           .catch(function (err) {

//           });
//       }
//     })
//   );
// });


//cache-then-network-offline
self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') {
    return;
  }

  if (event.request.url === POSTS_FEED_URL) {
    event.respondWith(fetch(event.request)
      .then(function (res) {
        if (!res.ok) {
          throw new Error('Posts request failed with status ' + res.status);
        }
        var clonedRes = res.clone();
        return clonedRes.json()
          .then(function (posts) {
            if (posts && posts.posts) {
              posts = posts.posts;
            }
            var postList = [];
            if (posts && typeof posts === 'object') {
              Object.keys(posts).forEach(function (key) {
                var post = posts[key];
                if (post && typeof post === 'object') {
                  postList.push(Object.assign({}, post, {
                    id: post.id || key
                  }));
                }
              });
            }
            return clearAllData('posts')
              .then(function () {
                return Promise.all(postList.map(function (post) {
                  return writeData('posts', post);
                }));
              });
          })
          .then(function () {
            return res;
          })
          .catch(function (err) {
            console.log('Error while loading posts', err);
            return Response.error();
          });
      })
    );
  } else if (isInArray(event.request.url, STATIC_FILES)) {
    event.respondWith(
      caches.match(event.request)
    );
  } else {
    event.respondWith(
      caches.match(event.request)
      .then(function (response) {
        if (response) {
          return response;
        } else {
          return fetch(event.request)
            .then(function (res) {
              return caches.open(CACHE_DYNAMIC_NAME)
                .then(function (cache) {
                  cache.put(event.request.url, res.clone());
                  return res;
                })
            })
            .catch(function (err) {
              return caches.open(CACHE_STATIC_NAME)
                .then(function (cache) {
                  return cache.match('/offline.html');
                });
            });
        }
      })
    );
  }
});

self.addEventListener('sync', function (event) {
  if (event.tag === 'sync-new-posts') {
    event.waitUntil(
      readAllData('sync-posts')
        .then(function (posts) {
          return Promise.all(posts.map(function (post) {
            return fetch(POSTS_URL, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'accept': 'application/json'
              },
              body: JSON.stringify({
                id: post.id,
                title: post.title,
                location: post.location,
                image: post.image
              })
            })
              .then(function (res) {
                if (!res.ok) {
                  throw new Error('Post synchronization failed with status ' + res.status);
                }
                return deleteItemFromData('sync-posts', post.id);
              });
          }));
        })
    );
  }
});





//       caches.open(CACHE_DYNAMIC_NAME)
//       .then(function (cache) {
//         return fetch(event.request)
//           .then(function (res) {
//             if (!res.ok) {
//               throw new Error('Feed request failed with status ' + res.status);
//             }
//             return cache.put(event.request, res.clone())
//               .then(function () {
//                 return res;
//               });
//           })
//           .catch(function (error) {
//             return cache.match(event.request)
//               .then(function (cachedResponse) {
//                 if (cachedResponse) {
//                   return cachedResponse;
//                 }
//                 throw error;
//               });
//           });
//       })
//     );
//   } else {
//     event.respondWith(
//       caches.match(event.request)
//       .then(function (response) {
//         if (response) {
//           return response;
//         } else {
//           return fetch(event.request)
//             .then(function (res) {
//               return caches.open(CACHE_DYNAMIC_NAME)
//                 .then(function (cache) {
//                   cache.put(event.request.url, res.clone());
//                   return res;
//                 })
//             })
//             .catch(function (err) {
//               return caches.open(CACHE_STATIC_NAME)
//                 .then(function (cache) {
//                   return cache.match('/offline.html');
//                 });
//             });
//         }
//       })
//     );
//   }
// });
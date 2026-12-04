// Firebase Cloud Messaging Service Worker (PWA)
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCvjTTn638iZJLb3aH8O_LJ8FiGwMeD8Rc',
  authDomain: 'yuemei-b2d94.firebaseapp.com',
  projectId: 'yuemei-b2d94',
  storageBucket: 'yuemei-b2d94.firebasestorage.app',
  messagingSenderId: '369032008646',
  appId: '1:369032008646:web:817ad93bd5c8cfabc818c7',
}

importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js')

firebase.initializeApp(FIREBASE_CONFIG)
const messaging = firebase.messaging()

messaging.onBackgroundMessage((payload) => {
  const data = payload.data || {}
  const title = data.title_zh || payload.notification?.title || '新消息'
  const body = data.body_zh || payload.notification?.body || ''
  self.registration.showNotification(title, {
    body,
    icon: '/static/logo.png',
    data: data,
  })
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data || {}
  const orderId = data.order_id || ''
  const url = orderId
    ? '/#/pages/order/detail?id=' + orderId + '&type=' + (data.order_type || '1')
    : '/#/pages/message/list'
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url === url && 'focus' in client) {
          return client.focus()
        }
      }
      if (clients.openWindow) return clients.openWindow(url)
    })
  )
})

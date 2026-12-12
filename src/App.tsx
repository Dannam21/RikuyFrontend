import { useState } from 'react'
import Login from './pages/Login'
import Register from './pages/Register'

type Screen = 'login' | 'register'

export default function App() {
  const [screen, setScreen] = useState<Screen>('login')

  if (screen === 'register') {
    return (
      <Register
        onRegister={async ({ name, email }) => {
          // TODO: conectar con Firebase Authentication, por ejemplo:
          // const cred = await createUserWithEmailAndPassword(auth, email, password)
          // await updateProfile(cred.user, { displayName: name })
          await new Promise((r) => setTimeout(r, 900))
          console.log('Cuenta creada:', name, email)
        }}
        onGoToLogin={() => setScreen('login')}
      />
    )
  }

  return (
    <Login
      onLogin={async ({ email }) => {
        // TODO: conectar con Firebase Authentication, por ejemplo:
        // await signInWithEmailAndPassword(auth, email, password)
        await new Promise((r) => setTimeout(r, 900))
        console.log('Sesión iniciada:', email)
      }}
      onCreateAccount={() => setScreen('register')}
      onForgotPassword={() => console.log('Recuperar contraseña')}
    />
  )
}

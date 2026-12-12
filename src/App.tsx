import Login from './pages/Login'

export default function App() {
  return (
    <Login
      onLogin={async ({ email }) => {
        // TODO: conectar con Firebase Authentication, por ejemplo:
        // await signInWithEmailAndPassword(auth, email, password)
        await new Promise((r) => setTimeout(r, 900))
        console.log('Sesión iniciada:', email)
      }}
      onCreateAccount={() => console.log('Ir a registro')}
      onForgotPassword={() => console.log('Recuperar contraseña')}
    />
  )
}

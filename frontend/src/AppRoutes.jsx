import { useEffect, useState } from 'react'

import './App.css'
import AuthChoice from './pages/AuthChoice'
import AuthLogin from './pages/AuthLogin'
import AuthRegister from './pages/AuthRegister'
import TeacherDashboard from './pages/TeacherDashboard'
import Activity from './pages/Activity'
import Category from './pages/Category'
import TeacherLiveSession from './pages/TeacherLiveSession'
import StudentLiveSession from './pages/StudentLiveSession'
import ResponseHistory from './pages/ResponseHistory'
import NotFound from './pages/NotFound'
import DirectJoin from './pages/DirectJoin'
import Account from './pages/Account'

import { Routes, Route, Navigate, Link, useParams } from "react-router-dom"
import { fetchHealth } from './services/api'
import { useNavigate, useLocation } from 'react-router-dom'
import ProtectedRoute from "./components/ProtectedRoute"
import NavBar from "./components/NavBar"
import { userAuth, AuthCheck } from "./components/AuthContext"

function Logout() {
    const { logout } = userAuth();
    useEffect(() => {
        logout();
        localStorage.clear();
    }, [logout]);

    return <Navigate to="/join" replace/>;
}

function Choice() {
    const nav = useNavigate();
    const [healthStatus, setHealthStatus] = useState('checking');

    useEffect(() => {
    const loadHealth = async () => {
      try {
        const data = await fetchHealth()
        setHealthStatus(data.status ?? 'unknown')
      } catch {
        setHealthStatus('offline')
      }
    }
    loadHealth()
    }, [])
    return(
        <AuthChoice
            onJoin={() => nav("/join")}
            onMake={() => nav("/teacher")}
            health={healthStatus}
        />
    )
}

function Login(){
    const { login } = userAuth();
    const nav = useNavigate();

    return (
        <AuthLogin
            onSuccess={() => {
                nav("/");
                login();
                }
            }
            onRegister={() => nav("/register")}
            />
    )
}

function Register(){
    const nav = useNavigate();
    return (
        <AuthRegister
            onSuccess={() => nav("/login")}
        />
    )
}

function Join(){
    const nav = useNavigate();
    const { enterSesh } = userAuth();
    
    const handleJoinSuccess = (data) => {
      const participantId = data?.participant_id || null
      const roomCode = data?.room_code || ''
      if (roomCode) {
        sessionStorage.setItem('participantId', participantId || '')
        sessionStorage.setItem('participantRoomCode', roomCode)
        enterSesh(roomCode);
        nav(`/session/${roomCode}`, { replace: true, state: { participantId } })
      }
    }
    return (
        <DirectJoin
          onJoinSuccess={handleJoinSuccess}
        />
    )
}

function UserAccount(){
    const nav = useNavigate();
    return <Account onLogout={() => nav("/logout", {replace: true})}/>
}

function ActivityWrapper() {
  const navigate = useNavigate()
  const location = useLocation();
  const fromCategoryId = location.state?.fromCategoryId;
  const { activityId } = useParams()
  if (!activityId) {
    navigate('/teacher')
    return null
  }
  if (fromCategoryId) {
    return <Activity activityId={activityId} onBack={() => navigate(`/teacher/category/${fromCategoryId}`)} />
  } 
  else {
    return <Activity activityId={activityId} onBack={() => navigate('/teacher')} />
  }
}

function CategoryWrapper() {
  const navigate = useNavigate()
  const { categoryId } = useParams()
  if (!categoryId) {
    navigate('/teacher')
    return null
  }
  return <Category categoryId={categoryId} onBack={() => navigate('/teacher')} />  
}

export default function AppRoutes() {
  return (
    <main className="app">
      <NavBar/>

      <section className="page-grid">
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Choice />
              </ProtectedRoute>
            }
          />
          <Route
            path="/login"
            element={
              <ProtectedRoute redirectTo="/" reverse={true}>
                <Login/>
              </ProtectedRoute>
            }
          />
          <Route
            path="/logout"
            element={
              <ProtectedRoute>
                <Logout/>
              </ProtectedRoute>
            }
          />
          <Route
            path="/register"
            element={
              <ProtectedRoute redirectTo="/teacher" reverse={true}>
                <Register/>
              </ProtectedRoute>
            }
          />
          <Route path="/join/" element={<Join />} />
          <Route path="/join/:roomCode" element={<Join />} />
          <Route path="/session/:roomCode" element={<StudentLiveSession/>} />
          <Route
            path="/teacher"
            element={
                <ProtectedRoute>
                  <TeacherDashboard/>
                </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/activity/:activityId"
            element={
              <ProtectedRoute>
                <ActivityWrapper />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/category/:categoryId"
            element={
              <ProtectedRoute>
                <CategoryWrapper />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/session/:roomCode"
            element={
              <ProtectedRoute>
                <TeacherLiveSession />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-responses"
            element={
                <ProtectedRoute>
                    <ResponseHistory />
                </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
                <ProtectedRoute>
                    <UserAccount/>
                </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound/>} />
        </Routes>
      </section>
    </main>
  );
}

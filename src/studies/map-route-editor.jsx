import {createRoot} from 'react-dom/client'
import {BrowserRouter} from 'react-router-dom'
import '../index.css'
import BackgroundMusic from '../components/BackgroundMusic.jsx'
import MapCottonStudyPage from '../pages/MapCottonStudyPage.jsx'
createRoot(document.getElementById('root')).render(<BrowserRouter><BackgroundMusic><MapCottonStudyPage routeEditing /></BackgroundMusic></BrowserRouter>)

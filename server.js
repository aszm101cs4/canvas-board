// import modules
const express = require('express'); // Express framework
const path = require('path'); // to handle file dir paths
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args)); // to make HTTP requests from backend

const app = express();

app.use(express.json()); // parse incoming JSON data for POST requests from frontend (not read-only)
app.use(express.static(path.join(__dirname, 'public'))); // configure server to serve static files from public dir (route def order matters)

// endpoint to securely fetch course assignments from Canvas
app.get('/api/canvas/assignments', async (request, response) => {
    // extract auth header + Canvas domain from query params
    const authHeader = request.headers.authorization;
    const canvasDomain = request.query.domain || 'katyisd.instructure.com';

    if (!authHeader) {
        return response.status(401).json({ error: 'authorization bearer token is required' });
    }

    try {
        // fetch active courses from Canvas API
        const coursesResponse = await fetch(`https://${canvasDomain}/api/v1/courses?enrollment_state=active`, {
            method: 'GET',
            headers: {
                'Authorization': authHeader
            }
        });

        if (!coursesResponse.ok) {
            return response.status(401).json({ error: 'invalid canvas token or domain' });
        }

        const courses = await coursesResponse.json();
        let allAssignments = [];

        // iterate through active courses to fetch upcoming assignments
        for (const course of courses) {
            if (!course.name) continue;

            const assignResponse = await fetch(`https://${canvasDomain}/api/v1/courses/${course.id}/assignments?bucket=upcoming`, {
                method: 'GET',
                headers: {
                    'Authorization': authHeader
                }
            });

            if (assignResponse.ok) {
                const assignments = await assignResponse.json();
                // attach course name to each assignment object
                assignments.forEach(assign => {
                    assign.courseName = course.name;
                    allAssignments.push(assign);
                });
            }
        }

        // sort assignments chronologically by due date
        allAssignments.sort((a, b) => new Date(a.due_at || '9999-12-31') - new Date(b.due_at || '9999-12-31'));

        // send parsed assignment array back to client
        response.json(allAssignments);
    } catch (err) {
        console.error('failed fetching canvas data:', err);
        response.status(500).json({ error: 'internal server error connecting to canvas' });
    }
});

// route root path to index.html
app.get('/', (request, response) => {
    response.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// export app for Vercel
module.exports = app;

// listen for incoming HTTP network requests (if run locally)
if (require.main === module) { // require.main = entry point file executed by Node, module = current JS file; only true when run from terminal
    const PORT = process.env.PORT || 3000; // process.env.PORT = environment var PORT set by host provider, 3000 = fallback for when running on PC
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}
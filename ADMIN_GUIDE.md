# Velxio Multi-User - Admin Guide

Day-to-day administration of a self-hosted instance. For installation
options, volumes and environment variables see DEPLOYMENT.md.

## Roles

| Role | Can |
|------|-----|
| ADMIN | everything a teacher can do, plus platform administration |
| TEACHER | create classrooms and exercises, grade submissions |
| STUDENT | join classrooms with a code, submit exercises, own their projects |

The first account created on a fresh database is ADMIN; every later
registration is STUDENT.

## Promoting a user to teacher or admin

There is no admin panel yet; run this inside the container (replace
`velxio` with your container name and `alice` with the username):

```bash
docker exec -it velxio python -c "
import asyncio
from app.database.session import get_db_context
from app.models.user import User, UserRole

async def promote():
    async with get_db_context() as db:
        user = await User.get_by_username(db, 'alice')
        user.role = UserRole.TEACHER  # or UserRole.ADMIN
        await db.commit()
        print('done')

asyncio.run(promote())
"
```

On TrueNAS, get a shell in the app container first (Apps -> your app ->
shell icon) and run the `python -c "..."` part from `/app`.

## Where the data lives

Everything lives in the `/app/data` volume:

- `velxio.db` - the SQLite database: users, classrooms, exercises,
  submissions, projects
- `.secret_key` - the auto-generated JWT signing key

## Backups

```bash
docker exec velxio python -c "import sqlite3; print('\n'.join(sqlite3.connect('/app/data/velxio.db').iterdump()))" > backup.sql
```

or simply stop the container and copy the whole `/app/data` directory.

## The user flow

- `/login`, `/register` - accounts (email + username + password, JWT
  cookies)
- `/teacher` - teacher dashboard: classrooms, exercises, submissions,
  grading
- `/student` - student view: join a classroom with its code, see assigned
  exercises, submit
- `/` - the simulator/editor. Every user gets personal server-side project
  storage; `.vlx` export/import still works.

## Classroom flow

1. A teacher creates a classroom; the API returns a join code.
2. Students register, then join with the code from their student dashboard.
3. The teacher creates exercises (code, circuit, hybrid or quiz type,
   optional rubric, group work, due dates, late penalties).
4. Students submit; the teacher grades per rubric criterion and returns
   the submission with feedback.

## Live collaboration (optional)

Co-editing uses WebRTC (Yjs) and needs a signaling server. Without
`VITE_COLLAB_SIGNALING_URL` baked into the image at build time, the feature
stays inactive and nothing tries to connect anywhere.

## Resetting the instance

Delete the `/app/data` volume to reset everything: every account,
classroom, exercise and project. There is no undo; back up first.

## Support

- Issues: https://github.com/Samcel12/velxio_multi_user/issues
- Deployment reference: DEPLOYMENT.md

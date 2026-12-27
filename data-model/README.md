# The data model

What the API keeps, and where. Each file has the types of one collection, as they are in the database.

**This is documentation.** The code does not use it: what the database accepts is said by the schemas in `src`. A change in a schema has to be written here too. Later this folder will be the contract that the API and the web share, and then it will be checked.

| Collection   | Where     | What it has                                    | Types                          | Schema                                   |
| ------------ | --------- | ---------------------------------------------- | ------------------------------ | ---------------------------------------- |
| `users`      | MongoDB   | The accounts.                                  | [users.ts](users.ts)           | `src/users/schemas`                      |
| `activities` | MongoDB   | The activities of the three types.             | [activities.ts](activities.ts) | `src/activities/schemas`                 |
| `classes`    | MongoDB   | The classes, their students and what they do.  | [classes.ts](classes.ts)       | `src/classes/classes.schema.ts`          |
| `results`    | MongoDB   | Each time that an activity is finished.        | [results.ts](results.ts)       | `src/results/results.schema.ts`          |
| `games`      | Firestore | The group games, that the browsers follow.     | [games.ts](games.ts)           | `src/games/game.interfaces.ts`           |
| `players`    | MongoDB   | Who is in each game. Temporary.                | [temporary.ts](temporary.ts)   | `src/games/players.schema.ts`            |
| `turns`      | MongoDB   | Who does a shared work. Temporary.             | [temporary.ts](temporary.ts)   | `src/games/turns.schema.ts`              |
| `attempts`   | MongoDB   | How many times something was tried. Temporary. | [temporary.ts](temporary.ts)   | `src/shared/attempts/attempts.schema.ts` |

The first versions also kept `groups` and `records` in MongoDB. Nothing uses them now, except deleting an account, which takes its data out of them.

## How they are related

```mermaid
erDiagram
  users ||--o{ activities : "author"
  users }o--o{ activities : "likedActivities"
  users ||--o{ classes : "owner"
  users }o--o{ classes : "members.user"
  classes }o--o{ activities : "activities, assignments"
  users ||--o{ results : "user"
  activities ||--o{ results : "activity"
  users ||--o{ games : "status.organizer"
  classes |o--o{ games : "classId"
  activities ||--o{ games : "info.activityId"
  games |o--o{ results : "gameCode"
  games ||--o{ players : "game"
  users ||--o{ players : "user"
```

The databases do not check these relations: the API does. So an id can be of something that is not there any more, and that is why `results`, `classes.assignments` and `games` keep the titles as they were.

## What is not kept

These are worked out each time from what is kept:

- **If an activity is archived**: from its `lastUse`, after 400 days.
- **How many people have a star on it**: from the `likedActivities` of the users.
- **The marks of a class, and its report**: from the `results` of its students since each activity was given to them.
- **The progress and the statistics**: from `results`.

## Fields that can be missing

A field with `?` can be missing in the documents that were saved before it existed. The API always reads them with a value for that case, which is written next to each one. No document has to be changed when a new field is added.

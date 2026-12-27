# TEXTOO, the API

## Purpose

Textoo is a web application for teaching and learning languages. It is based on well established activities focused on language and aims to give them new
momentum by making dynamic activities for groups or individuals that can be both fun and educational. A specific focus is given to learning metrics and other
features that highlight focus the activity towards education rather than pure passtime gamification.

Although this code is public, it is subject to [creative commons license](https://github.com/fcesc-code/pre/blob/main/LICENSE.md). The project is also open for
contributions from July 2022.

This application is developed as the final project for the
[Web apps and sites development Master](https://estudis.uoc.edu/ca/masters-universitaris/desenvolupament-llocs-aplicacions-web/presentacio)
by [Universitat Oberta de Catalunya](http://uoc.edu). \

## Where it is

- **The web:** <https://textoo-fcd1f.web.app>
- **The code of the web:** [textoo-front](https://github.com/fcesc-code/textoo-front), made with [Angular](https://angular.dev). Its README explains how the parts work together.
- **The code of the API:** this repository, made with [NestJS](https://nestjs.com) and [MongoDB](https://www.mongodb.com). It runs as a function of Firebase.

## How it works

Each part of `src` is a module:

| Folder                     | What it has                                                                 |
| -------------------------- | --------------------------------------------------------------------------- |
| `users`, `auth`, `account` | The accounts, the sessions, changing the password and deleting the account. |
| `activities`               | The activities, with an address for each type.                              |
| `results`                  | Marks the answers, keeps them and makes the statistics.                     |
| `classes`                  | The classes, their students and their activities.                           |
| `games`                    | The group games: who plays, the answers and the results.                    |

What is kept, and the types of each collection, are in [data-model](data-model/README.md).

An activity can be for everybody or, with `visibility: 'classes'`, only for the classes and the games of its author. For the others it does not exist.

The solutions of an activity have their own address, `/activities/:id/solutions`. It refuses them to those who are in a group game with that activity, until the game is over.

The mistakes take points away, so that answering without knowing gives nothing on average: in an activity with options, one part of the points of the question for each wrong option; when selecting text, the same as a right answer for each selection that has nothing to do with the right ones. The rules are in `results/grade.ts`, and the page has the same ones to show the points at once.

Everything that arrives is checked with the classes of the folders `dtos`. What is not there is ignored.

## How to start it

It needs [Node.js](https://nodejs.org) 24.

1. `npm ci` installs the packages.
2. Write the settings, as explained below.
3. `npm run start:dev` starts the API at <http://localhost:3000>, and restarts it with each change.

### Settings

The API needs two values that are never in the code:

| Name          | What it is                                                                  |
| ------------- | --------------------------------------------------------------------------- |
| `MONGODB_URI` | The address of the database, with its user and password.                    |
| `SECRET_KEY`  | A long random text that signs the sessions. Changing it closes all of them. |

- **To develop**, write them in `.env.development.local`, with a database that is not the real one. Git ignores this file. The tests need neither of them.
- **In Google**, they are in Secret Manager. `firebase functions:secrets:set MONGODB_URI` asks for the value and keeps it. A new value is used after the next deployment.

### The group games

The games are in Firestore, in the project `textoo` of the web, because the browsers see there each change at once. They only read them: the API makes the changes.

- **To develop**, start the emulator with `npm run firestore` in [textoo-front](https://github.com/fcesc-code/textoo-front), and write `FIRESTORE_EMULATOR_HOST=127.0.0.1:8085` in `.env.development.local`. Without it the games do not work, so that nobody develops with the real ones.
- **In Google**, the account that runs the function, `textoo-backend@appspot.gserviceaccount.com`, needs the role _Cloud Datastore User_ in the project `textoo`.

### The two functions

Both answer the same. `api` is of the first generation, the old one. `textoo` is of the second one, and is the one that will stay: once the web asks it, `api` can be deleted.

The first deployment of `textoo` needs the services _Cloud Run Admin API_ and _Eventarc API_ in the project `textoo-backend`.

### Deployment

What gets to `main` is published after passing the checks, and then the API is asked if it works. This needs the variables `GOOGLE_IDENTITY_PROVIDER` and
`GOOGLE_SERVICE_ACCOUNT` in the repository. Without them, nothing is published. If a version is wrong, revert its pull request.

To publish from a computer, use `npm run deploy`. It runs with Node 22, although the tests need Node 24.

### When something fails

The errors of the API and those of the browsers of the people are in the [logs of Google](https://console.cloud.google.com/logs/query?project=textoo-backend), for 30 days. To see those of the browsers, search `"Site error"`. They say the page and the place in the code, but not who it was.

### Commands

| Command             | What it does                                                           |
| ------------------- | ---------------------------------------------------------------------- |
| `npm run start:dev` | Starts the API, and restarts it with each change.                      |
| `npm run lint:ci`   | Looks for mistakes with ESLint. `npm run lint` also fixes what it can. |
| `npm run test:ci`   | Runs the tests once, with a MongoDB in memory.                         |
| `npm run build`     | Compiles the API in `dist`.                                            |

## License

This application is developed under the creative commons license. Check out the details in the [LICENSE](https://github.com/fcesc-code/textoo-back/blob/main/LICENSE.md) :open_book:.

## Contributions

Do you want to suggest a new feature, or have you found a mistake? Open an [issue](https://github.com/fcesc-code/textoo-back/issues).

## Credits

Professor: César Pablo Córcoles Briongos.

Tutor: Carles Arnal Castello.

Wherever appropriate, credit is given to author as a comment in specific file.

## Author

Francesc Brugarolas, [Github repo](https://github.com/fcesc-code/)

April 2022.

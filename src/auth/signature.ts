import SECRET_KEY from './../keys/SECRET.KEY';

/** Signs the sessions, and has to be the same to check them. */
export const SECRET = process.env.SECRET_KEY || SECRET_KEY;

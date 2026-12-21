-- Run in a new SQLite database. This is classroom executable SQL.
CREATE TABLE STOCK (
 BookID TEXT PRIMARY KEY NOT NULL,
 Title TEXT NOT NULL,
 Price REAL NOT NULL CHECK (Price >= 0),
 InStock INTEGER NOT NULL CHECK (InStock IN (0, 1))
);
INSERT INTO STOCK VALUES
 ('N01', 'Orbits', 14, 1),
 ('N02', 'Horizon', 7, 1),
 ('N03', 'River', 18, 0),
 ('N04', 'Horizon', 16, 1),
 ('N05', 'Bloom', 10, 1),
 ('N06', 'Beacon', 9, 0),
 ('N07', 'Tides', 21, 1);

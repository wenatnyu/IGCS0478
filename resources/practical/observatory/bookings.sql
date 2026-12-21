CREATE TABLE BOOKING (
    SlotID INTEGER PRIMARY KEY,
    Club TEXT NOT NULL,
    Dome TEXT NOT NULL,
    Seats INTEGER NOT NULL,
    Confirmed INTEGER NOT NULL
);
INSERT INTO BOOKING VALUES
(31, 'Vega', 'East', 6, 1),
(32, 'Lyra', 'West', 8, 1),
(33, 'Vega', 'East', 5, 0),
(34, 'Nova', 'East', 3, 1),
(35, 'Orbit', 'East', 8, 1),
(36, 'Lyra', 'West', 7, 0);

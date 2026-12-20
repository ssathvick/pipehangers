-- Private status only. The immutable notification stores both rendered messages.
CREATE TABLE phs_iq_demo_delivery (
 room TEXT NOT NULL,
 version INTEGER NOT NULL,
 channel TEXT NOT NULL CHECK (channel IN ('email','whatsapp')),
 state TEXT NOT NULL CHECK (state IN ('sending','accepted','rejected','unknown','unconfigured')),
 attempted TEXT NOT NULL,
 provider_reference TEXT,
 PRIMARY KEY(room,version,channel)
);

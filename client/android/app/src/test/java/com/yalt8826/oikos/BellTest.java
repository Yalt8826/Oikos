package com.yalt8826.oikos;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.json.JSONArray;
import org.json.JSONException;
import org.junit.Test;

public class BellTest {
    private static final String ALL = "[{\"at\":100,\"title\":\"a\"},{\"at\":200,\"title\":\"b\"},{\"at\":300,\"title\":\"c\"}]";

    private static Bell.Rung at(long now) throws JSONException {
        return Bell.Rung.at(now, new JSONArray(ALL));
    }

    @Test
    public void theOneThatIsDueRings_andTheOthersWait() throws JSONException {
        assertEquals("a", at(100).bell().getString("title"));
        assertEquals(200, at(100).left().getJSONObject(0).getLong("at"));
    }

    @Test
    public void ofSeveralMissedOnlyTheLastRings() throws JSONException {
        assertEquals("b", at(299).bell().getString("title"));
        assertEquals(1, at(299).left().length());
    }

    @Test
    public void tooEarlyNothingRingsAndNothingIsLost() throws JSONException {
        assertNull(at(99).bell());
        assertEquals(3, at(99).left().length());
    }
}

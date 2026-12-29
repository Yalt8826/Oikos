package com.yalt8826.oikos.lock;

import static com.yalt8826.oikos.lock.Plan.NO_END;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import com.yalt8826.oikos.lock.Plan.Held;
import com.yalt8826.oikos.lock.Plan.Now;
import com.yalt8826.oikos.lock.Plan.Why;
import java.util.List;
import org.json.JSONException;
import org.junit.Test;

public class PlanTest {
    /** Some day at 10:00. */
    private static final long TEN = 1_766_464_200_000L;

    private static long at(double minutes) {
        return TEN + Math.round(minutes * 60_000);
    }
    private static Held round(int n, double from, double to) {
        return new Held("r" + n, at(from), at(to), "Read 30 pages", n, 3);
    }
    /** Three rounds of 25 minutes, with 5 between them. */
    private static final List<Held> ROUNDS = List.of(round(1, 0, 25), round(2, 30, 55), round(3, 60, 85));
    private static final Held RUNS = new Held("s", at(0), NO_END, "Read 30 pages", 0, 0);

    private static Plan plan(Held... held) {
        return Plan.NONE.then(List.of(held), at(0));
    }
    private static Plan rounds() {
        return Plan.NONE.then(ROUNDS, at(0));
    }
    private static Held stoppedAt(Held held, double minutes) {
        return new Held(held.id(), held.from(), at(minutes), held.task(), held.round(), held.rounds());
    }
    private static Why why(Plan plan, double minutes) {
        Now now = plan.at(at(minutes));
        return now == null ? null : now.why();
    }

    @Test
    public void closedInRounds_openInBreaks_andOverAfterTheLast() {
        assertEquals(Why.ROUND, why(rounds(), 0));
        assertEquals(Why.ROUND, why(rounds(), 24.99));
        assertEquals(Why.BREAK, why(rounds(), 25));
        assertEquals(Why.ROUND, why(rounds(), 30));
        assertNull(why(rounds(), 85));
    }

    @Test
    public void itSaysWhenThisIsOver_andWhenAllOfItIs() {
        Now round = rounds().at(at(10)), rest = rounds().at(at(26));
        assertEquals(at(25), round.until());
        assertEquals(at(85), round.ends());
        assertTrue(round.closesApps());
        assertEquals(at(30), rest.until());
        assertEquals(at(85), rest.ends());
        assertEquals(2, rest.held().round());
        assertFalse(rest.closesApps());
    }

    @Test
    public void aRoundThatRanToItsEndOpensAtOnce() {
        // As the app says it in the break, and once the rounds are forgotten at home.
        assertEquals(Why.BREAK, why(rounds().then(ROUNDS, at(25.1)), 25.1));
        assertNull(why(rounds().then(List.of(round(3, 60, 85)), at(85.1)), 85.1));
    }

    @Test
    public void aSessionLastsUntilItIsStopped_andTenMinutesMore() {
        Plan stopped = plan(RUNS).then(List.of(stoppedAt(RUNS, 40)), at(40));
        assertEquals(Why.SESSION, why(plan(RUNS), 600));
        assertEquals(Why.STOPPED, why(stopped, 40));
        assertEquals(at(50), stopped.at(at(40)).until());
        assertEquals(Why.STOPPED, why(stopped, 49.9));
        assertNull(why(stopped, 50));
    }

    @Test
    public void roundsThatAreStoppedStayClosedForTenMinutesToo() {
        Plan stopped = rounds().then(List.of(stoppedAt(ROUNDS.get(0), 12)), at(12));
        assertEquals(Why.STOPPED, why(stopped, 21.9));
        assertNull(why(stopped, 22));
    }

    @Test
    public void stoppedInABreak_itIsOver() {
        assertNull(why(rounds().then(List.of(ROUNDS.get(0)), at(27)), 27));
    }

    @Test
    public void aBreakTakenEarlyIsNoWayIn() {
        List<Held> early = List.of(stoppedAt(ROUNDS.get(0), 3), round(2, 8, 33), round(3, 38, 63));
        Plan plan = rounds().then(early, at(3));
        assertEquals(Why.STOPPED, why(plan, 3));
        assertEquals(at(63), plan.at(at(3)).ends());
        assertEquals(Why.ROUND, why(plan, 8));
        assertEquals(Why.BREAK, why(plan, 34));
    }

    @Test
    public void theNextRoundBeforeItsTimeIsNoStop() {
        List<Held> early = List.of(ROUNDS.get(0), round(2, 27, 52), round(3, 57, 82));
        Plan plan = rounds().then(early, at(27));
        assertEquals(Why.ROUND, why(plan, 27));
        assertEquals(Why.BREAK, why(plan, 53));
    }

    @Test
    public void deletedOrSignedOut_itCountsAsStopped() {
        assertEquals(Why.STOPPED, why(plan(RUNS).then(List.of(), at(5)), 14));
        assertNull(why(plan(RUNS).then(List.of(), at(5)), 15));
    }

    @Test
    public void sayingItAgainChangesNothing() {
        Plan stopped = plan(RUNS).then(List.of(stoppedAt(RUNS, 40)), at(40));
        Plan later = stopped.then(List.of(), at(45)).then(List.of(stoppedAt(RUNS, 40)), at(46));
        assertEquals(at(50), later.at(at(46)).until());
    }

    @Test
    public void anotherSessionTakesOver() {
        Held next = new Held("t", at(40), NO_END, "Gym", 0, 0);
        Plan plan = plan(RUNS).then(List.of(stoppedAt(RUNS, 40), next), at(40));
        assertEquals("Gym", plan.at(at(41)).held().task());
        assertEquals(Why.SESSION, why(plan, 55));
    }

    @Test
    public void stoppedOnThePcLongAgo_itIsOpenAsSoonAsThisIsKnown() {
        assertNull(why(plan(RUNS).then(List.of(stoppedAt(RUNS, 20)), at(60)), 60));
        assertEquals(Why.STOPPED, why(plan(RUNS).then(List.of(stoppedAt(RUNS, 55)), at(60)), 60));
    }

    @Test
    public void aPcWithItsClockAhead() {
        Held ahead = new Held("p", at(1), NO_END, "Read 30 pages", 0, 0);
        assertEquals(Why.SESSION, why(plan(ahead), 0));
        // Stopped there at what is here still to come.
        assertEquals(Why.STOPPED, why(plan(RUNS).then(List.of(stoppedAt(RUNS, 41)), at(40)), 49));
    }

    @Test
    public void aClockSetBackKeepsNothingClosedForHours() {
        assertNull(why(plan(RUNS).then(List.of(), at(300)), 5));
    }

    @Test
    public void keptAndReadAgainItIsTheSame() throws JSONException {
        Plan plan = plan(RUNS).then(List.of(stoppedAt(RUNS, 40), RUNS), at(41));
        assertEquals(plan, Plan.from(plan.toJson()));
        assertEquals(rounds(), Plan.from(rounds().toJson()));
    }
}

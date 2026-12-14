// Conformance test harness for Compose (counterpart of test/harness.tsx and Harness.swift). Part of the generator, changed by hand
// together with tools/generate/compose.mjs. Tests run on the JVM (Robolectric) in the same process as the component: props are
// Kotlin values, it reads states and tokens from custom semantics keys (morphicalInspect), accessibility from the merged tree.
package dev.morphical.conformance

import kotlin.math.abs
import org.robolectric.Shadows
import androidx.compose.ui.geometry.Rect
import androidx.compose.runtime.snapshots.Snapshot
import dev.morphical.LocalMorphicalTrigger
import androidx.compose.ui.platform.ViewRootForTest
import android.view.MotionEvent
import android.view.WindowManager
import android.view.ViewGroup
import android.view.View
import android.os.SystemClock
import android.view.KeyEvent as AndroidKeyEvent
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.focus.FocusManager
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.nativeKeyCode
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsConfiguration
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.isFocused
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import dev.morphical.LocalMorphicalContentColor
import dev.morphical.MorphicalPlainText
import dev.morphical.MorphicalPartKey
import dev.morphical.MorphicalStatesKey
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.onFirst
import dev.morphical.MorphicalTokensKey
import dev.morphical.morphicalTag
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail

/** Step target: the component root, an anatomy part, or a scene part (fixture). */
sealed interface Target {
    data object Root : Target
    data class Part(val name: String) : Target
    data class Fixture(val name: String) : Target
}

enum class Pointer { mouse, touch }

/** Scenario scene from the spec (fixture.parts): slot content by name and the component's surroundings. A scene part carries the tag fixture.<name>. */
interface MorphicalFixture {
    @Composable fun part(name: String)
    @Composable fun scene(content: @Composable () -> Unit) = content()
}

object NoFixture : MorphicalFixture {
    @Composable override fun part(name: String) {}
}

class Recorder {
    val calls = mutableListOf<Pair<String, Map<String, String>>>()
    fun record(name: String, payload: Map<String, String> = emptyMap()) { calls += name to payload }
}

class Harness<P>(
    private val rule: ComposeContentTestRule,
    private val component: String,
    initial: P,
    private val fixture: MorphicalFixture,
    private val content: @Composable (P, Recorder) -> Unit,
) {
    private var props by mutableStateOf(initial)
    private val rec = Recorder()
    private lateinit var focusManager: FocusManager
    private lateinit var view: android.view.View
    private var down: Pair<Target, Pointer>? = null

    /**
     * The animation clock advances only by hand (wait): after an action a few frames run, so the progress of a transition is visible
     * (content still present after setProps), not just its end.
     */
    private fun settle() {
        repeat(2) { rule.mainClock.advanceTimeByFrame() }
        rule.waitForIdle()
    }

    init {
        rule.mainClock.autoAdvance = false
        rule.setContent {
            focusManager = LocalFocusManager.current
            view = LocalView.current
            fixture.scene { content(props, rec) }
        }
        settle()
        // The window starts in touch mode without focus, like on a device after launch.
        rule.runOnIdle { view.isFocusableInTouchMode = true }
        touchMode(true)
    }

    /**
     * Window touch mode (Android turns it on with every touch and mouse click, a key turns it off). Compose takes the input mode from it
     * (focusVisible only in keyboard mode). Test input goes directly to Compose, outside ViewRootImpl, so it is done by hand.
     * Returns whether focus moved because of it (leaving the mode without focus gives focus to the first element).
     */
    private fun touchMode(on: Boolean): Boolean {
        var moved = false
        rule.runOnIdle {
            // Touch mode applies to the whole display: it switches in all windows (popup, dialog), the result comes from the main one.
            for (w in windows()) {
                val root = w.parent ?: continue
                val m = root.javaClass.getDeclaredMethod("ensureTouchMode", Boolean::class.javaPrimitiveType)
                m.isAccessible = true
                val r = m.invoke(root, on) as Boolean
                if (w === view.rootView) moved = r
            }
        }
        settle()
        return moved
    }

    /** Root views of the app windows (main window, popups, dialogs) in order of addition (the last one is on top). */
    private fun windows(): List<View> {
        val c = Class.forName("android.view.WindowManagerGlobal")
        val g = c.getMethod("getInstance").invoke(null)
        val f = c.getDeclaredField("mViews").apply { isAccessible = true }
        @Suppress("UNCHECKED_CAST")
        return (f.get(g) as List<View>).toList().ifEmpty { listOf(view.rootView) }
    }

    /** The Compose view in a window (PopupLayout and dialog have it as a child). */
    private fun composeView(v: View): View? {
        if (v is ViewRootForTest) return v
        if (v is ViewGroup) for (i in 0 until v.childCount) composeView(v.getChildAt(i))?.let { return it }
        return null
    }

    /**
     * Keys go to the window with window focus: the topmost focusable window (dialog, popup with focusable) through its root
     * (so Dialog and PopupLayout handle Escape and back like on a device), otherwise the main window.
     */
    private fun keyView(): View = windows().lastOrNull { w ->
        val lp = w.layoutParams as? WindowManager.LayoutParams
        w !== view.rootView && w.isShown && lp != null && lp.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE == 0
    } ?: view

    /**
     * Touch outside a popup window: WindowManager sends ACTION_OUTSIDE to windows with FLAG_WATCH_OUTSIDE_TOUCH (Compose popup)
     * when a touch starts outside them. The harness emulates this for windows above the main window that do not contain the press target.
     */
    private fun touchOutside(target: SemanticsNode) {
        var n = target
        while (n.parent != null) n = n.parent!!
        val rootId = n.id
        rule.runOnIdle {
            for (w in windows()) {
                if (w === view.rootView) continue
                val lp = w.layoutParams as? WindowManager.LayoutParams ?: continue
                if (lp.flags and WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH == 0) continue
                val cv = composeView(w) as? ViewRootForTest ?: continue
                if (cv.semanticsOwner.unmergedRootSemanticsNode.id == rootId) continue
                val now = SystemClock.uptimeMillis()
                val e = MotionEvent.obtain(now, now, MotionEvent.ACTION_OUTSIDE, 0f, 0f, 0)
                w.dispatchTouchEvent(e)
                e.recycle()
            }
        }
        settle()
    }

    /**
     * Press point: the element center, and when another marked part covers it (e.g. a dialog panel over the scrim), a corner or edge
     * of the element that is not covered. So the press targets the element itself, not what lies above it.
     */
    private fun pressPoint(target: SemanticsNode): Offset {
        val b = target.boundsInRoot
        var r = target
        while (r.parent != null) r = r.parent!!
        val ancestors = generateSequence(target) { it.parent }.map { it.id }.toSet()
        val others = mutableListOf<androidx.compose.ui.geometry.Rect>()
        fun walk(x: SemanticsNode) {
            if (x.id !in ancestors && x.config.getOrNull(SemanticsProperties.TestTag) != null && x.id != target.id &&
                generateSequence(x) { it.parent }.none { it.id == target.id }) others += x.boundsInRoot
            x.children.forEach { walk(it) }
        }
        walk(r)
        val i = 4f
        val candidates = listOf(b.center, Offset(b.left + i, b.top + i), Offset(b.right - i, b.top + i), Offset(b.left + i, b.bottom - i),
            Offset(b.right - i, b.bottom - i), Offset(b.center.x, b.top + i), Offset(b.center.x, b.bottom - i))
        val p = candidates.firstOrNull { c -> others.none { it.contains(c) } } ?: b.center
        return p - b.topLeft
    }

    private fun tag(t: Target) = when (t) {
        Target.Root -> morphicalTag(component, "root")
        is Target.Part -> morphicalTag(component, t.name)
        is Target.Fixture -> "fixture.${t.name}"
    }

    /** Target node: the merged tree (what TalkBack reads), or the unmerged one (parts inside a merged element). */
    private fun matcher(t: Target): SemanticsMatcher {
        val tag = tag(t)
        return SemanticsMatcher("tag $tag") { n -> n.config.getOrNull(SemanticsProperties.TestTag) == tag || n.config.getOrNull(MorphicalPartKey) == tag }
    }

    private fun node(t: Target, merged: Boolean = false): SemanticsNodeInteraction =
        rule.onAllNodes(matcher(t), useUnmergedTree = !merged).onFirst()

    private fun nodes(t: Target, merged: Boolean = false): List<SemanticsNode> =
        rule.onAllNodes(matcher(t), useUnmergedTree = !merged).fetchSemanticsNodes(atLeastOneRootRequired = false)

    private fun config(t: Target, merged: Boolean = true): SemanticsConfiguration = node(t, merged).fetchSemanticsNode("$t missing").config

    /**
     * The condition holds immediately, or within at most 5 frames (80 ms, shorter than the fastest transition from tokens): enough for
     * an effect and a redraw after an action, but it does not hide timing (only wait advances that).
     */
    private fun eventually(message: String, cond: () -> Boolean) {
        repeat(5) {
            if (cond()) return
            rule.mainClock.advanceTimeByFrame()
            rule.waitForIdle()
        }
        if (!cond()) fail(message)
    }

    // --- actions ---------------------------------------------------------------

    fun press(t: Target, pointer: Pointer) {
        touchMode(true)
        val target = node(t, merged = true).fetchSemanticsNode("$t missing")
        touchOutside(target)
        val at = pressPoint(target)
        when (pointer) {
            Pointer.touch -> node(t, merged = true).performTouchInput { click(at) }
            Pointer.mouse -> node(t, merged = true).performMouseInput { click(at) }
        }
        settle()
    }

    /**
     * Programmatic focus (element.focus()). Elements with an action (clickable) are not focusable in touch mode
     * (Focusability.SystemDefined), so the mode is left first, as if the keyboard drove focus.
     */
    fun focus(t: Target) {
        if (view.isInTouchMode) touchMode(false)
        node(t, merged = true).performSemanticsAction(SemanticsActions.RequestFocus)
        settle()
    }

    fun blur() {
        rule.runOnIdle { focusManager.clearFocus(force = true) }
        settle()
    }

    /**
     * A key as from a hardware keyboard (ViewRootImpl.checkForLeavingTouchModeAndConsume): a key leaves
     * touch mode; when the first element gets focus because of it, a navigation key (Tab, arrows) is consumed.
     * Then it goes through the Compose root view (switches the input mode to keyboard).
     */
    private fun sendKey(code: Int, meta: Int = 0) {
        if (view.isInTouchMode && touchMode(false) && code in NAVIGATION_KEYS) return
        val now = SystemClock.uptimeMillis()
        rule.runOnIdle { keyView().dispatchKeyEvent(AndroidKeyEvent(now, now, AndroidKeyEvent.ACTION_DOWN, code, 0, meta)) }
        rule.runOnIdle { keyView().dispatchKeyEvent(AndroidKeyEvent(now, now, AndroidKeyEvent.ACTION_UP, code, 0, meta)) }
        settle()
    }

    private val NAVIGATION_KEYS = setOf(
        AndroidKeyEvent.KEYCODE_TAB, AndroidKeyEvent.KEYCODE_DPAD_UP, AndroidKeyEvent.KEYCODE_DPAD_DOWN, AndroidKeyEvent.KEYCODE_DPAD_LEFT,
        AndroidKeyEvent.KEYCODE_DPAD_RIGHT, AndroidKeyEvent.KEYCODE_DPAD_CENTER, AndroidKeyEvent.KEYCODE_MOVE_HOME, AndroidKeyEvent.KEYCODE_MOVE_END,
        AndroidKeyEvent.KEYCODE_PAGE_UP, AndroidKeyEvent.KEYCODE_PAGE_DOWN,
    )

    fun tab(shift: Boolean) = sendKey(AndroidKeyEvent.KEYCODE_TAB, if (shift) AndroidKeyEvent.META_SHIFT_ON or AndroidKeyEvent.META_SHIFT_LEFT_ON else 0)

    fun key(k: Key) = sendKey(k.nativeKeyCode)

    /** Typing character by character (like a keyboard): the field gets each character separately. Without a text field the character goes as a key (typeahead). */
    fun type(text: String) {
        for (ch in text) {
            val field = rule.onAllNodes(isFocused() and SemanticsMatcher.keyIsDefined(SemanticsActions.SetText), useUnmergedTree = true)
                .fetchSemanticsNodes(atLeastOneRootRequired = false)
            if (field.isNotEmpty()) {
                // Character at the end of the text (like typing into a field after focus): the field gets the text with one more character.
                val n = rule.onAllNodes(isFocused() and SemanticsMatcher.keyIsDefined(SemanticsActions.SetText), useUnmergedTree = true).onFirst()
                val now = field.first().config.getOrNull(SemanticsProperties.EditableText)?.text ?: ""
                n.performTextReplacement(now + ch)
            }
            else sendKey(AndroidKeyEvent.keyCodeFromString("KEYCODE_" + ch.uppercaseChar()))
            settle()
        }
    }

    fun hover(t: Target) {
        node(t, merged = true).performMouseInput { moveTo(center) }
        settle()
    }

    fun unhover(t: Target) {
        node(t, merged = true).performMouseInput { moveTo(Offset(-20f, -20f)) }
        settle()
    }

    fun pointerDown(t: Target, pointer: Pointer) {
        touchMode(true)
        when (pointer) {
            Pointer.touch -> node(t, merged = true).performTouchInput { down(center) }
            Pointer.mouse -> node(t, merged = true).performMouseInput { moveTo(center); press() }
        }
        down = t to pointer
        settle()
    }

    /** The pointer leaves the element with the button pressed. */
    fun pointerLeave(t: Target) {
        val (dt, p) = down ?: (t to Pointer.mouse)
        when (p) {
            Pointer.touch -> node(dt, merged = true).performTouchInput { moveTo(Offset(-20f, -20f)) }
            Pointer.mouse -> node(dt, merged = true).performMouseInput { moveTo(Offset(-20f, -20f)) }
        }
        settle()
    }

    /** Release over the target (even a different one than where the press started): coordinates are converted into the press node. */
    fun pointerUp(t: Target) {
        val (dt, p) = down ?: (t to Pointer.mouse)
        val origin = node(dt, merged = true).fetchSemanticsNode().boundsInRoot
        val target = node(t, merged = true).fetchSemanticsNode().boundsInRoot
        val at = target.center - origin.topLeft
        when (p) {
            Pointer.touch -> node(dt, merged = true).performTouchInput { moveTo(at); up() }
            Pointer.mouse -> node(dt, merged = true).performMouseInput { moveTo(at); release() }
        }
        down = null
        settle()
    }

    fun setProps(change: (P) -> P) {
        // A state write is announced right away (otherwise the Recomposer would see it only after the next loop pass, after the test action).
        rule.runOnIdle {
            props = change(props)
            Snapshot.sendApplyNotifications()
        }
        settle()
    }

    /**
     * Window size per the width from the contract (narrow 360, medium 768, wide 1280 dp, height 800 dp): changes the display
     * size (without recreating the activity) and the windows are remeasured, like a window resize on a device.
     */
    fun resize(width: String) {
        val dp = mapOf("narrow" to 360, "medium" to 768, "wide" to 1280)[width] ?: error("Unknown width $width")
        rule.runOnIdle {
            val density = view.resources.displayMetrics.density
            val display = Shadows.shadowOf(view.display)
            display.setWidth((dp * density).toInt())
            display.setHeight((800 * density).toInt())
            for (w in windows()) w.requestLayout()
        }
        settle()
        settle()
    }

    /** Node rectangle on the screen (popup and dialog windows have their own position). */
    private fun screenRect(n: SemanticsNode): Rect {
        val p = n.positionOnScreen
        return Rect(p.x, p.y, p.x + n.size.width, p.y + n.size.height)
    }

    /** Viewport: the app window (window root) on the screen. */
    private fun viewport(): Rect {
        val loc = IntArray(2)
        lateinit var r: Rect
        rule.runOnIdle {
            val w = view.rootView
            w.getLocationOnScreen(loc)
            r = Rect(loc[0].toFloat(), loc[1].toFloat(), (loc[0] + w.width).toFloat(), (loc[1] + w.height).toFloat())
        }
        return r
    }

    /** Position relative to another element or the viewport (of = null): inside, above, below, before, after, sameWidth, centeredOn. */
    fun expectGeometry(t: Target, relation: String, of: Target?) {
        val e = 1.5f
        var last = ""
        val ok = runCatching { eventually("") {
            val a = screenRect(node(t).fetchSemanticsNode("$t missing"))
            val b = of?.let { screenRect(node(it).fetchSemanticsNode("$it missing")) } ?: viewport()
            last = "$a relative to $b"
            when (relation) {
                "inside" -> a.left >= b.left - e && a.top >= b.top - e && a.right <= b.right + e && a.bottom <= b.bottom + e
                "above" -> a.bottom <= b.top + e
                "below" -> a.top >= b.bottom - e
                "before" -> a.right <= b.left + e
                "after" -> a.left >= b.right - e
                "sameWidth" -> abs(a.width - b.width) <= e
                "centeredOn" -> {
                    val vertical = a.bottom <= b.top + e || a.top >= b.bottom - e
                    if (vertical) abs(a.center.x - b.center.x) <= e else abs(a.center.y - b.center.y) <= e
                }
                else -> error("Unknown relation $relation")
            }
        } }.isSuccess
        if (!ok) fail("position $t $relation relative to ${of ?: "viewport"}: $last")
    }

    fun wait(ms: Int) {
        rule.mainClock.advanceTimeBy(ms.toLong(), ignoreFrameDuration = true)
        settle()
    }

    // --- expectations ----------------------------------------------------------

    fun expectEvent(name: String, times: Int?, with: Map<String, String>? = null) {
        settle()
        val calls = rec.calls.filter { it.first == name }
        if (times == null) assertTrue("event $name did not fire", calls.isNotEmpty()) else assertEquals("call count of $name", times, calls.size)
        if (with != null) {
            val last = calls.lastOrNull()?.second ?: emptyMap()
            for ((k, v) in with) assertEquals("$name.$k", v, last[k])
        }
    }

    private fun hasRole(c: SemanticsConfiguration, r: String): Boolean = when {
        r.startsWith("Role.") -> c.getOrNull(SemanticsProperties.Role)?.toString() == r.removePrefix("Role.")
        r == "NoRole" -> c.getOrNull(SemanticsProperties.Role) == null
        r == "ProgressBarRangeInfo" -> c.getOrNull(SemanticsProperties.ProgressBarRangeInfo) != null
        r == "SetText" -> c.getOrNull(SemanticsActions.SetText) != null
        r == "Heading" -> c.getOrNull(SemanticsProperties.Heading) != null
        r == "SelectableGroup" -> c.getOrNull(SemanticsProperties.SelectableGroup) != null
        r == "IsDialog" -> c.getOrNull(SemanticsProperties.IsDialog) != null
        r == "CollectionInfo" -> c.getOrNull(SemanticsProperties.CollectionInfo) != null
        r == "Selected" -> c.getOrNull(SemanticsProperties.Selected) != null
        else -> error("Role $r has no translation in the harness (core/platforms/compose.yaml).")
    }

    fun expectRole(t: Target, accepted: List<String>) {
        val c = config(t)
        assertTrue("$t: role ${c.getOrNull(SemanticsProperties.Role)}, expected one of $accepted", accepted.any { hasRole(c, it) })
    }

    /** Accessible name: content description, otherwise text (merged node, as TalkBack reads it). */
    private fun ownName(c: SemanticsConfiguration): String {
        val desc = c.getOrNull(SemanticsProperties.ContentDescription)?.joinToString(" ")
        if (!desc.isNullOrEmpty()) return desc
        return c.getOrNull(SemanticsProperties.Text)?.joinToString(" ") { it.text } ?: ""
    }

    /** Name from content (a container without its own name): texts of visible descendants in tree order. */
    private fun contentName(n: SemanticsNode): String {
        if (n.config.getOrNull(SemanticsProperties.HideFromAccessibility) != null) return ""
        val own = ownName(n.config)
        if (own.isNotEmpty()) return own
        return n.children.map { contentName(it) }.filter { it.isNotEmpty() }.joinToString(" ")
    }

    private fun nameOf(t: Target): String {
        val own = ownName(config(t))
        if (own.isNotEmpty()) return own
        return nodes(t).firstOrNull()?.let { contentName(it) } ?: ""
    }

    fun expectName(t: Target, name: String) = eventually("$t: name \"${nameOf(t)}\", expected \"$name\"") { nameOf(t) == name }

    fun expectFocused(t: Target, value: Boolean) {
        settle()
        val focused = nodes(t, merged = true)
            .any { it.config.getOrNull(SemanticsProperties.Focused) == true }
        assertEquals("$t: focus", value, focused)
    }

    /** Abstract state through the compose profile key (semantics.states). */
    fun expectSemantic(t: Target, key: String, value: String?) {
        val check: () -> Boolean = {
            val c = config(t, merged = key != "HideFromAccessibility")
            when (key) {
                "Disabled" -> (c.getOrNull(SemanticsProperties.Disabled) != null) == (value == "true")
                "Selected" -> (c.getOrNull(SemanticsProperties.Selected) ?: false) == (value == "true")
                "ToggleableState" -> c.getOrNull(SemanticsProperties.ToggleableState) ==
                    when (value) { "true" -> ToggleableState.On; "mixed" -> ToggleableState.Indeterminate; else -> ToggleableState.Off }
                "Expanded" -> if (value == "true") c.getOrNull(SemanticsActions.Collapse) != null else c.getOrNull(SemanticsActions.Expand) != null
                "HideFromAccessibility" -> (c.getOrNull(SemanticsProperties.HideFromAccessibility) != null) == (value == "true")
                "Error" -> (c.getOrNull(SemanticsProperties.Error) != null) == (value == "true")
                "LiveRegion" -> c.getOrNull(SemanticsProperties.LiveRegion) ==
                    when (value) { "polite" -> LiveRegionMode.Polite; "assertive" -> LiveRegionMode.Assertive; else -> null }
                "ProgressBarRangeInfo" -> {
                    val info = c.getOrNull(SemanticsProperties.ProgressBarRangeInfo)
                    if (value == null) info == ProgressBarRangeInfo.Indeterminate else info?.current == value.toFloat()
                }
                else -> error("State $key has no translation in the harness (core/platforms/compose.yaml).")
            }
        }
        eventually("$t: state $key, expected $value") { check() }
    }

    /**
     * Announcement: a live region of the given politeness (LiveRegionMode Polite or Assertive) contains the text. TalkBack announces
     * insertion and change of live region content, the test verifies the region and its content (it cannot hear the screen reader's speech).
     */
    fun expectAnnounced(text: String, politeness: String) {
        val mode = if (politeness == "assertive") LiveRegionMode.Assertive else LiveRegionMode.Polite
        val norm = { s: String -> s.replace(Regex("\\s+"), " ").trim() }
        eventually("announcement \"$text\" ($politeness)") {
            rule.onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, mode), useUnmergedTree = true)
                .fetchSemanticsNodes(atLeastOneRootRequired = false)
                .any { norm(allText(it)).contains(norm(text)) }
        }
    }

    /** All texts of the node and its descendants (even when the node has its own description). */
    private fun allText(n: SemanticsNode): String =
        (listOfNotNull(n.config.getOrNull(SemanticsProperties.Text)?.joinToString(" ") { it.text }) + n.children.map { allText(it) })
            .filter { it.isNotEmpty() }.joinToString(" ")

    private fun present(t: Target) = nodes(t).isNotEmpty()

    fun expectPresent(t: Target, value: Boolean) = eventually("$t: presence, expected $value") { present(t) == value }

    fun expectVisible(t: Target, value: Boolean) = eventually("$t: visibility, expected $value (${nodes(t).map { it.boundsInRoot }})") {
        val n = nodes(t).firstOrNull()
        val visible = n != null && n.layoutInfo.isPlaced && n.boundsInRoot.width > 1f && n.boundsInRoot.height > 1f
        visible == value
    }

    fun expectState(t: Target, name: String, active: Boolean) {
        val states = { config(t, merged = false).getOrNull(MorphicalStatesKey) ?: emptyList() }
        eventually("$t: states ${states()}, $name expected $active") { (name in states()) == active }
    }

    fun expectStyle(t: Target, property: String, value: String) {
        val tokens = { config(t, merged = false).getOrNull(MorphicalTokensKey) ?: emptyMap() }
        eventually("$t: $property = ${tokens()[property] ?: "none"}, expected $value") { (tokens()[property] ?: "none") == value }
    }

    /** Visibility is visual (a placed node with a nonzero area after clipping), hiding from TalkBack does not change it. */
    /** Nesting of present parts per anatomy.parent: an ancestor with the parent's (or root's) tag. */
    fun structure(parents: Map<String, String>) {
        settle()
        for ((part, parent) in parents) {
            val nodes = nodes(Target.Part(part))
            val want = morphicalTag(component, parent)
            for (n in nodes) {
                var p: SemanticsNode? = n.parent
                var ok = false
                while (p != null && !ok) {
                    if (p.config.getOrNull(SemanticsProperties.TestTag) == want || p.config.getOrNull(MorphicalPartKey) == want) ok = true
                    p = p.parent
                }
                assertTrue("$part is not inside $parent", ok)
            }
        }
    }
}

/** Scene element: a focusable action with text and the tag fixture.<name> (button, link, element before the component). */
@Composable
fun FixtureAction(name: String?, text: String, modifier: Modifier = Modifier, onClick: () -> Unit = {}) {
    BasicText(
        text,
        modifier.then(LocalMorphicalTrigger.current).then(if (name != null) Modifier.testTag("fixture.$name") else Modifier).clickable(onClick = onClick).padding(8.dp),
        style = TextStyle(color = LocalMorphicalContentColor.current.takeIf { it != Color.Unspecified } ?: Color.Black),
    )
}

/** Scene element: text with the tag fixture.<name> with inherited color and typography. */
@Composable
fun FixtureText(name: String?, text: String, modifier: Modifier = Modifier) =
    MorphicalPlainText(text, modifier.then(if (name != null) Modifier.testTag("fixture.$name") else Modifier))

using System.Collections;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;

namespace AutoClip
{
    /// <summary>
    ///     Genre-agnostic fallback: mashes a virtual gamepad (left stick and face buttons) at random.
    ///     Works with any game that reads gamepad bindings, such as the default InputSystem_Actions asset.
    /// </summary>
    public class RandomInputAutoPlayer : AutoPlayer
    {
        [SerializeField] private float minHoldSeconds = 0.3f;
        [SerializeField] private float maxHoldSeconds = 1.2f;
        [SerializeField] [Range(0f, 1f)] private float buttonChance = 0.4f;
        [SerializeField] private int seed;

        private static readonly GamepadButton[] Buttons =
            { GamepadButton.South, GamepadButton.West, GamepadButton.East, GamepadButton.North };

        private Gamepad _gamepad;

        public override IEnumerator Play()
        {
            _gamepad = InputSystem.AddDevice<Gamepad>("AutoClipGamepad");
            var random = new System.Random(seed);
            while (true)
            {
                var state = new GamepadState
                {
                    leftStick = Random2D(random)
                };
                if (random.NextDouble() < buttonChance)
                    state = state.WithButton(Buttons[random.Next(Buttons.Length)]);
                // Re-send the state every frame: the Editor resets devices on focus changes, for example when
                // the unity CLI sends a request, which would drop a state sent only once.
                var hold = Mathf.Lerp(minHoldSeconds, maxHoldSeconds, (float)random.NextDouble());
                for (var held = 0f; held < hold; held += FrameSeconds)
                {
                    InputSystem.QueueStateEvent(_gamepad, state);
                    yield return null;
                }
            }
        }

        public override void Cleanup()
        {
            if (_gamepad == null) return;
            InputSystem.RemoveDevice(_gamepad);
            _gamepad = null;
        }

        private static Vector2 Random2D(System.Random random)
        {
            var angle = (float)(random.NextDouble() * Mathf.PI * 2);
            return new Vector2(Mathf.Cos(angle), Mathf.Sin(angle));
        }
    }
}

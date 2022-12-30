class WordsMenu {
    constructor(words, parent_dom_id) {
        this.words = words;
        this.parent_dom_id = parent_dom_id;
        this.words_state = new Array(this.words.length);
        this.words_html_class = new Array(this.words.length);

        for (var i = 0; i < this.words.length; ++i) {
            this.words_state[i] = -1; // -1 means not used
            this.words_html_class = 'normal-li'

            // Add the word to the html
            this._addWord(i);
        }

        this.current_fill_value = 0;
        this.not_selected_value = -1;

    }

    _addWord(index) {
        var _this = this;

        // Get the parent element
        var ul = document.getElementById(this.parent_dom_id);

        // Create the word element
        var li = document.createElement("button");

        // Set the word text value
        li.appendChild(document.createTextNode(this.words[index]));

        // Set the word id
        li.setAttribute("id", index.toString); // added line

        li.classList.add("li")

        // Create the bind 
        li.click = function (value, item) {
            console.log("Click event: Setting word with index", this.id, " with value", _this.current_fill_value);
            _this.setValue(this.id);
        };

        // Append to the word in the list
        ul.appendChild(li);
    }

    reflect_state() {

    }

    render() {

    }

    setValue(word_index) {
        if (this.words_state[word_index] === this.current_fill_value)
            this.words_state[word_index] = -1;
        if (this.words_state[word_index] === -1)
            this.words_state[word_index] = this.current_fill_value;

        // Call Update and render
        this.reflect_state();
        this.render();
    }

}